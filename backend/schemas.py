from pydantic import BaseModel, EmailStr
from typing import List, Optional, Dict, Any

class SummaryRequest(BaseModel):
    skills: List[str]
    title: Optional[str] = "Professional"
    experience_level: Optional[str] = "Mid-level"
    additional_info: Optional[str] = ""

class ResumeSaveRequest(BaseModel):
    id: str
    user_id: Optional[str] = None
    title: str
    data: Dict[str, Any]

class UserRegister(BaseModel):
    fullname: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class ParseRequest(BaseModel):
    text: str
