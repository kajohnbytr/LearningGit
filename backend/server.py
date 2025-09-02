from fastapi import FastAPI, APIRouter, HTTPException, Response, Request, Cookie, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import httpx
import asyncio
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Pydantic models for serialization
class PyObjectId(ObjectId):
    @classmethod
    def __get_validators__(cls):
        yield cls.validate

    @classmethod
    def validate(cls, v):
        if not ObjectId.is_valid(v):
            raise ValueError("Invalid ObjectId")
        return ObjectId(v)

    @classmethod
    def __modify_schema__(cls, field_schema):
        field_schema.update(type="string")

# User Models
class User(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(ObjectId()), alias="_id")
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    profile: Dict[str, Any] = {}

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

class UserProfile(BaseModel):
    height: Optional[float] = None  # in cm
    weight: Optional[float] = None  # in kg
    age: Optional[int] = None
    activity_level: Optional[str] = "moderate"  # sedentary, light, moderate, high, extreme
    fitness_goals: List[str] = []  # weight_loss, muscle_gain, endurance, strength

# Exercise Models
class Exercise(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(ObjectId()), alias="_id")
    name: str
    category: str  # strength, cardio, flexibility, sports
    muscle_groups: List[str] = []
    equipment: List[str] = []
    instructions: List[str] = []
    difficulty: str = "beginner"  # beginner, intermediate, advanced
    image_url: Optional[str] = None
    video_url: Optional[str] = None

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

# Workout Models
class WorkoutExercise(BaseModel):
    exercise_id: str
    sets: int
    reps: Optional[int] = None
    duration: Optional[int] = None  # in seconds
    weight: Optional[float] = None  # in kg
    rest_time: Optional[int] = 60  # in seconds
    order: int

class Workout(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(ObjectId()), alias="_id")
    name: str
    description: Optional[str] = None
    category: str  # strength, cardio, flexibility, mixed
    difficulty: str = "beginner"
    duration: Optional[int] = None  # estimated duration in minutes
    exercises: List[WorkoutExercise] = []
    is_template: bool = True
    created_by: Optional[str] = None  # user_id for custom workouts
    created_at: datetime = Field(default_factory=datetime.utcnow)
    image_url: Optional[str] = None

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

# Workout Session Models
class WorkoutSessionExercise(BaseModel):
    exercise_id: str
    sets_completed: List[Dict[str, Any]] = []  # [{"reps": 12, "weight": 50, "duration": 30}]
    rest_time_used: List[int] = []  # actual rest times used

class WorkoutSession(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(ObjectId()), alias="_id")
    user_id: str
    workout_id: str
    workout_name: str
    started_at: datetime
    completed_at: Optional[datetime] = None
    exercises: List[WorkoutSessionExercise] = []
    total_duration: Optional[int] = None  # in minutes
    calories_burned: Optional[int] = None
    notes: Optional[str] = None
    is_completed: bool = False

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

# Progress Models
class DailyStats(BaseModel):
    id: Optional[str] = Field(default_factory=lambda: str(ObjectId()), alias="_id")
    user_id: str
    date: datetime
    workouts_completed: int = 0
    total_exercise_time: int = 0  # in minutes
    calories_burned: int = 0
    steps: int = 0
    water_intake: int = 0  # in ml
    weight: Optional[float] = None

    class Config:
        allow_population_by_field_name = True
        arbitrary_types_allowed = True
        json_encoders = {ObjectId: str}

# Request/Response Models
class AuthRequest(BaseModel):
    session_id: str

class LoginResponse(BaseModel):
    success: bool
    user: Optional[User] = None
    message: str

class WorkoutCreate(BaseModel):
    name: str
    description: Optional[str] = None
    category: str
    difficulty: str = "beginner"
    exercises: List[WorkoutExercise] = []
    image_url: Optional[str] = None

class WorkoutSessionStart(BaseModel):
    workout_id: str

class WorkoutSessionUpdate(BaseModel):
    exercise_id: str
    set_data: Dict[str, Any]  # {"reps": 12, "weight": 50}

class WorkoutSessionComplete(BaseModel):
    calories_burned: Optional[int] = None
    notes: Optional[str] = None

# Authentication helper
async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> Optional[User]:
    # Try to get session token from cookie first
    session_token = request.cookies.get("session_token")
    
    # Fallback to Authorization header
    if not session_token and credentials:
        session_token = credentials.credentials
    
    if not session_token:
        return None
    
    # Find user by session token
    user_doc = await db.users.find_one({"session_token": session_token})
    if not user_doc:
        return None
    
    return User(**user_doc)

async def require_auth(current_user: Optional[User] = Depends(get_current_user)) -> User:
    if not current_user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return current_user

# Auth routes
@api_router.post("/auth/login", response_model=LoginResponse)
async def login(auth_request: AuthRequest, response: Response):
    try:
        # Call Emergent auth API
        async with httpx.AsyncClient() as client:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": auth_request.session_id}
            )
            
            if auth_response.status_code != 200:
                return LoginResponse(success=False, message="Invalid session")
            
            user_data = auth_response.json()
            
            # Check if user exists
            existing_user = await db.users.find_one({"email": user_data["email"]})
            
            if existing_user:
                # Update session token
                await db.users.update_one(
                    {"email": user_data["email"]},
                    {"$set": {"session_token": user_data["session_token"]}}
                )
                existing_user["session_token"] = user_data["session_token"]
                user = User(**existing_user)
            else:
                # Create new user
                user = User(
                    email=user_data["email"],
                    name=user_data["name"],
                    picture=user_data.get("picture"),
                    session_token=user_data["session_token"]
                )
                user_dict = user.dict(by_alias=True)
                await db.users.insert_one(user_dict)
            
            # Set HTTP-only cookie
            response.set_cookie(
                key="session_token",
                value=user_data["session_token"],
                max_age=7 * 24 * 60 * 60,  # 7 days
                httponly=True,
                secure=True,
                samesite="none"
            )
            
            return LoginResponse(success=True, user=user, message="Login successful")
            
    except Exception as e:
        logging.error(f"Login error: {e}")
        return LoginResponse(success=False, message="Login failed")

@api_router.post("/auth/logout")
async def logout(response: Response, current_user: User = Depends(require_auth)):
    response.delete_cookie("session_token")
    return {"success": True, "message": "Logged out successfully"}

@api_router.get("/auth/me", response_model=User)
async def get_current_user_info(current_user: User = Depends(require_auth)):
    return current_user

# Exercise routes
@api_router.get("/exercises", response_model=List[Exercise])
async def get_exercises(category: Optional[str] = None):
    query = {}
    if category:
        query["category"] = category
    
    exercises = await db.exercises.find(query).to_list(100)
    # Convert ObjectId to string for each exercise
    for exercise in exercises:
        exercise["_id"] = str(exercise["_id"])
    return [Exercise(**exercise) for exercise in exercises]

@api_router.get("/exercises/{exercise_id}", response_model=Exercise)
async def get_exercise(exercise_id: str):
    exercise = await db.exercises.find_one({"_id": ObjectId(exercise_id)})
    if not exercise:
        raise HTTPException(status_code=404, detail="Exercise not found")
    exercise["_id"] = str(exercise["_id"])
    return Exercise(**exercise)

# Workout routes
@api_router.get("/workouts", response_model=List[Workout])
async def get_workouts(current_user: User = Depends(require_auth), is_template: Optional[bool] = None):
    query = {}
    if is_template is not None:
        query["is_template"] = is_template
    
    # Include both templates and user's custom workouts
    if is_template is None:
        query = {"$or": [{"is_template": True}, {"created_by": current_user.id}]}
    
    workouts = await db.workouts.find(query).to_list(100)
    # Convert ObjectId to string for each workout
    for workout in workouts:
        workout["_id"] = str(workout["_id"])
    return [Workout(**workout) for workout in workouts]

@api_router.post("/workouts", response_model=Workout)
async def create_workout(workout_data: WorkoutCreate, current_user: User = Depends(require_auth)):
    workout = Workout(
        **workout_data.dict(),
        is_template=False,  # User-created workouts are not templates
        created_by=current_user.id
    )
    workout_dict = workout.dict(by_alias=True)
    result = await db.workouts.insert_one(workout_dict)
    workout.id = str(result.inserted_id)
    return workout

@api_router.get("/workouts/{workout_id}", response_model=Workout)
async def get_workout(workout_id: str):
    workout = await db.workouts.find_one({"_id": ObjectId(workout_id)})
    if not workout:
        raise HTTPException(status_code=404, detail="Workout not found")
    workout["_id"] = str(workout["_id"])
    return Workout(**workout)

# Workout Session routes
@api_router.post("/workout-sessions/start", response_model=WorkoutSession)
async def start_workout_session(session_data: WorkoutSessionStart, current_user: User = Depends(require_auth)):
    # Get workout details
    workout = await db.workouts.find_one({"_id": ObjectId(session_data.workout_id)})
    if not workout:
        raise HTTPException(status_code=404, detail="Workout not found")
    
    session = WorkoutSession(
        user_id=current_user.id,
        workout_id=session_data.workout_id,
        workout_name=workout["name"],
        started_at=datetime.utcnow()
    )
    
    session_dict = session.dict(by_alias=True)
    result = await db.workout_sessions.insert_one(session_dict)
    session.id = str(result.inserted_id)
    return session

@api_router.put("/workout-sessions/{session_id}/exercise")
async def update_workout_session_exercise(
    session_id: str,
    update_data: WorkoutSessionUpdate,
    current_user: User = Depends(require_auth)
):
    # Find the session
    session = await db.workout_sessions.find_one({
        "_id": ObjectId(session_id),
        "user_id": current_user.id
    })
    
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found")
    
    # Update exercise data
    exercises = session.get("exercises", [])
    exercise_found = False
    
    for exercise in exercises:
        if exercise["exercise_id"] == update_data.exercise_id:
            exercise["sets_completed"].append(update_data.set_data)
            exercise_found = True
            break
    
    if not exercise_found:
        exercises.append({
            "exercise_id": update_data.exercise_id,
            "sets_completed": [update_data.set_data],
            "rest_time_used": []
        })
    
    await db.workout_sessions.update_one(
        {"_id": ObjectId(session_id)},
        {"$set": {"exercises": exercises}}
    )
    
    return {"success": True, "message": "Exercise updated"}

@api_router.put("/workout-sessions/{session_id}/complete")
async def complete_workout_session(
    session_id: str,
    completion_data: WorkoutSessionComplete,
    current_user: User = Depends(require_auth)
):
    session = await db.workout_sessions.find_one({
        "_id": ObjectId(session_id),
        "user_id": current_user.id
    })
    
    if not session:
        raise HTTPException(status_code=404, detail="Workout session not found")
    
    completed_at = datetime.utcnow()
    started_at = session["started_at"]
    total_duration = int((completed_at - started_at).total_seconds() / 60)
    
    update_data = {
        "completed_at": completed_at,
        "total_duration": total_duration,
        "is_completed": True
    }
    
    if completion_data.calories_burned:
        update_data["calories_burned"] = completion_data.calories_burned
    if completion_data.notes:
        update_data["notes"] = completion_data.notes
    
    await db.workout_sessions.update_one(
        {"_id": ObjectId(session_id)},
        {"$set": update_data}
    )
    
    # Update daily stats
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    await db.daily_stats.update_one(
        {"user_id": current_user.id, "date": today},
        {
            "$inc": {
                "workouts_completed": 1,
                "total_exercise_time": total_duration,
                "calories_burned": completion_data.calories_burned or 0
            }
        },
        upsert=True
    )
    
    return {"success": True, "message": "Workout completed"}

@api_router.get("/workout-sessions", response_model=List[WorkoutSession])
async def get_workout_sessions(
    current_user: User = Depends(require_auth),
    limit: int = 20,
    is_completed: Optional[bool] = None
):
    query = {"user_id": current_user.id}
    if is_completed is not None:
        query["is_completed"] = is_completed
    
    sessions = await db.workout_sessions.find(query).sort("started_at", -1).limit(limit).to_list(limit)
    return [WorkoutSession(**session) for session in sessions]

# Progress routes
@api_router.get("/progress/daily")
async def get_daily_progress(current_user: User = Depends(require_auth), days: int = 30):
    end_date = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    start_date = end_date - timedelta(days=days)
    
    stats = await db.daily_stats.find({
        "user_id": current_user.id,
        "date": {"$gte": start_date, "$lte": end_date}
    }).sort("date", 1).to_list(days)
    
    return [DailyStats(**stat) for stat in stats]

@api_router.get("/progress/summary")
async def get_progress_summary(current_user: User = Depends(require_auth)):
    # Get today's stats
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_stats = await db.daily_stats.find_one({"user_id": current_user.id, "date": today})
    
    # Get current workout streak
    pipeline = [
        {"$match": {"user_id": current_user.id, "workouts_completed": {"$gt": 0}}},
        {"$sort": {"date": -1}},
        {"$limit": 100}
    ]
    recent_stats = await db.daily_stats.aggregate(pipeline).to_list(100)
    
    # Calculate streak
    streak = 0
    for stat in recent_stats:
        if stat["workouts_completed"] > 0:
            streak += 1
        else:
            break
    
    # Get total stats
    total_workouts = await db.workout_sessions.count_documents({
        "user_id": current_user.id,
        "is_completed": True
    })
    
    return {
        "today": DailyStats(**today_stats) if today_stats else DailyStats(
            user_id=current_user.id, 
            date=today
        ),
        "streak": streak,
        "total_workouts": total_workouts
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    # Initialize sample data if needed
    await init_sample_data()

async def init_sample_data():
    # Check if exercises exist
    exercise_count = await db.exercises.count_documents({})
    if exercise_count == 0:
        # Add sample exercises
        sample_exercises = [
            {
                "name": "Push-ups",
                "category": "strength",
                "muscle_groups": ["chest", "shoulders", "triceps"],
                "equipment": [],
                "instructions": [
                    "Start in a plank position with hands shoulder-width apart",
                    "Lower your body until chest nearly touches the floor",
                    "Push back up to starting position",
                    "Keep your core engaged throughout"
                ],
                "difficulty": "beginner",
                "image_url": "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b"
            },
            {
                "name": "Pull-ups",
                "category": "strength",
                "muscle_groups": ["back", "biceps"],
                "equipment": ["pull-up bar"],
                "instructions": [
                    "Hang from a pull-up bar with palms facing away",
                    "Pull your body up until chin clears the bar",
                    "Lower back down with control",
                    "Keep your core tight"
                ],
                "difficulty": "intermediate",
                "image_url": "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5"
            },
            {
                "name": "Dumbbell Press",
                "category": "strength",
                "muscle_groups": ["chest", "shoulders", "triceps"],
                "equipment": ["dumbbells"],
                "instructions": [
                    "Lie on a bench with dumbbells in each hand",
                    "Press weights up until arms are fully extended",
                    "Lower weights back to chest level",
                    "Maintain control throughout the movement"
                ],
                "difficulty": "beginner",
                "image_url": "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61"
            },
            {
                "name": "Battle Ropes",
                "category": "cardio",
                "muscle_groups": ["arms", "core", "shoulders"],
                "equipment": ["battle ropes"],
                "instructions": [
                    "Hold rope ends with both hands",
                    "Create waves by moving arms up and down alternately",
                    "Keep your core engaged",
                    "Maintain steady rhythm"
                ],
                "difficulty": "intermediate",
                "image_url": "https://images.unsplash.com/photo-1599058917212-d750089bc07e"
            },
            {
                "name": "Deadlifts",
                "category": "strength",
                "muscle_groups": ["back", "glutes", "hamstrings"],
                "equipment": ["barbell"],
                "instructions": [
                    "Stand with feet hip-width apart, bar over mid-foot",
                    "Bend at hips and knees to grip the bar",
                    "Lift by driving through heels and extending hips",
                    "Keep back straight throughout the movement"
                ],
                "difficulty": "intermediate",
                "image_url": "https://images.unsplash.com/photo-1517836357463-d25dfeac3438"
            }
        ]
        
        await db.exercises.insert_many(sample_exercises)
        
        # Add sample workout templates
        exercise_ids = await db.exercises.find({}, {"_id": 1}).to_list(10)
        exercise_id_strs = [str(ex["_id"]) for ex in exercise_ids]
        
        sample_workouts = [
            {
                "name": "Beginner Full Body",
                "description": "A great starting workout for beginners",
                "category": "strength",
                "difficulty": "beginner",
                "duration": 30,
                "is_template": True,
                "exercises": [
                    {"exercise_id": exercise_id_strs[0], "sets": 3, "reps": 10, "rest_time": 60, "order": 1},
                    {"exercise_id": exercise_id_strs[2], "sets": 3, "reps": 8, "weight": 20, "rest_time": 90, "order": 2}
                ],
                "image_url": "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b"
            },
            {
                "name": "Upper Body Strength",
                "description": "Focus on building upper body strength",
                "category": "strength",
                "difficulty": "intermediate",
                "duration": 45,
                "is_template": True,
                "exercises": [
                    {"exercise_id": exercise_id_strs[1], "sets": 4, "reps": 8, "rest_time": 120, "order": 1},
                    {"exercise_id": exercise_id_strs[2], "sets": 4, "reps": 10, "weight": 25, "rest_time": 90, "order": 2}
                ],
                "image_url": "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5"
            },
            {
                "name": "HIIT Cardio Blast",
                "description": "High-intensity interval training for cardio",
                "category": "cardio",
                "difficulty": "intermediate",
                "duration": 20,
                "is_template": True,
                "exercises": [
                    {"exercise_id": exercise_id_strs[3], "sets": 4, "duration": 30, "rest_time": 30, "order": 1}
                ],
                "image_url": "https://images.unsplash.com/photo-1599058917212-d750089bc07e"
            }
        ]
        
        await db.workouts.insert_many(sample_workouts)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()