import os
import random
import hashlib
import uuid
import re
import json
import httpx
from typing import Optional
from fastapi import FastAPI, HTTPException, status, Header, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel

# Load environment variables
load_dotenv()

# Import SQLite database helpers and schemas
from database import (
    init_db, save_resume, load_resumes, get_resume, delete_resume,
    create_user, get_user_by_email, get_user_by_id
)
from schemas import SummaryRequest, ResumeSaveRequest, UserRegister, UserLogin, ParseRequest

class ErrorLogRequest(BaseModel):
    message: str
    filename: str
    lineno: int
    colno: int
    stack: Optional[str] = None

app = FastAPI(
    title="AI-Powered Resume Builder API",
    description="Backend API for managing resumes, authenticating users, and parsing text via Gemini AI",
    version="2.0.0"
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize database
@app.on_event("startup")
def startup_event():
    init_db()

@app.post("/api/log-error")
def log_browser_error(req: ErrorLogRequest):
    print(f"\n[BROWSER ERROR] {req.message} at {req.filename}:{req.lineno}:{req.colno}")
    if req.stack:
        print(f"Stack trace:\n{req.stack}\n")
    return {"status": "logged"}

# --- UTILS: PASSWORD HASHING & AUTHS ---
def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()

def get_current_user_id(authorization: Optional[str] = Header(None)) -> Optional[str]:
    """
    Extracts the user ID from Authorization header.
    Format: 'Bearer user_id_here' or 'user_id_here'
    """
    if not authorization:
        return None
    if authorization.startswith("Bearer "):
        return authorization.replace("Bearer ", "").strip()
    return authorization.strip()

# --- AUTH ENDPOINTS ---

@app.post("/api/auth/register")
def api_register(req: UserRegister):
    # Check if user already exists
    existing = get_user_by_email(req.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Account with this email address already exists."
        )
    
    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    pwd_hash = hash_password(req.password)
    
    user = create_user(user_id, req.fullname, req.email, pwd_hash)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create user account due to database constraints."
        )
        
    return {
        "status": "success",
        "user": {
            "id": user["id"],
            "fullname": user["fullname"],
            "email": user["email"]
        },
        "token": user["id"] # Use user_id as token for simplified SPA auth
    }

@app.post("/api/auth/login")
def api_login(req: UserLogin):
    user = get_user_by_email(req.email)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )
        
    pwd_hash = hash_password(req.password)
    if user["password_hash"] != pwd_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )
        
    return {
        "status": "success",
        "user": {
            "id": user["id"],
            "fullname": user["fullname"],
            "email": user["email"]
        },
        "token": user["id"]
    }

@app.get("/api/auth/me")
def api_auth_me(authorization: Optional[str] = Header(None)):
    user_id = get_current_user_id(authorization)
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token is missing."
        )
        
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user session."
        )
        
    return {
        "id": user["id"],
        "fullname": user["fullname"],
        "email": user["email"]
    }

# --- AI SUMMARY GENERATION ENDPOINT ---

def generate_fallback_summary(skills, title, experience_level, additional_info):
    adjectives = ["Highly motivated", "Results-oriented", "Detail-oriented", "Proactive", "Innovative"]
    strengths = [
        "excellent technical and analytical problem-solving skills",
        "a proven track record of designing highly scalable components",
        "outstanding team communication and collaborative abilities"
    ]
    goals = [
        f"excel as a {title or 'engineer'} and deliver critical technical initiatives",
        "drive key application improvements in a high-growth environment"
    ]
    skills_str = ", ".join(skills) if skills else "general software technologies"
    
    adj = random.choice(adjectives)
    strength = random.choice(strengths)
    goal = random.choice(goals)
    
    summary = f"{adj} {title or 'Professional'} with skills in {skills_str}. "
    summary += f"Recognized for {strength}. "
    summary += f"Seeking to {goal}."
    return summary

@app.post("/api/generate-summary")
async def generate_summary(req: SummaryRequest):
    api_key = os.getenv("GEMINI_API_KEY")
    
    if not api_key:
        fallback = generate_fallback_summary(req.skills, req.title, req.experience_level, req.additional_info)
        return {"summary": fallback, "source": "local_generative_fallback"}
        
    skills_list = ", ".join(req.skills) if req.skills else "general tech skills"
    prompt = (
        f"Write a professional, compelling, and high-impact resume summary or career objective (maximum 2-3 sentences) "
        f"for a professional with the following profile:\n"
        f"- Professional Title: {req.title or 'Professional'}\n"
        f"- Core Skills: {skills_list}\n"
        f"- Experience Level: {req.experience_level or 'Mid-level'}\n"
    )
    if req.additional_info:
        prompt += f"- Focus Area: {req.additional_info}\n"
        
    prompt += (
        "\nRules:\n"
        "1. Write in a polished, recruiter-optimized style under 65 words.\n"
        "2. Do not use generic placeholders.\n"
        "3. Output ONLY the summary text, with no extra commentary."
    )
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = {"contents": [{"parts": [{"text": prompt}]}]}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=payload, timeout=10.0)
            
        if response.status_code != 200:
            return {"summary": generate_fallback_summary(req.skills, req.title, req.experience_level, req.additional_info), "source": "local_generative_fallback"}
            
        res_data = response.json()
        raw_text = res_data["candidates"][0]["content"]["parts"][0]["text"].strip()
        return {"summary": raw_text, "source": "gemini_api"}
    except Exception:
        return {"summary": generate_fallback_summary(req.skills, req.title, req.experience_level, req.additional_info), "source": "local_generative_fallback"}

# --- AI RESUME PARSING ENDPOINT ---

def parse_resume_offline_fallback(text: str) -> dict:
    """
    Intelligent local regex parser that reads unstructured resume text 
    and constructs a valid ResumeState payload.
    """
    lines = [line.strip() for line in text.split("\n") if line.strip()]
    
    fullname = "Alexander Wright"
    if lines:
        # Assume first line could be a name if it has 2-3 capitalized words
        first_line = lines[0]
        if re.match(r"^[A-Z][a-z]+\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?$", first_line):
            fullname = first_line

    # Regex searchers
    email_match = re.search(r"[\w\.-]+@[\w\.-]+\.\w+", text)
    phone_match = re.search(r"(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}", text)
    linkedin_match = re.search(r"(linkedin\.com/in/[\w\-]+)", text, re.IGNORECASE)
    github_match = re.search(r"(github\.com/[\w\-]+)", text, re.IGNORECASE)
    
    email = email_match.group(0) if email_match else ""
    phone = phone_match.group(0) if phone_match else ""
    linkedin = linkedin_match.group(0) if linkedin_match else ""
    github = github_match.group(0) if github_match else ""
    
    # Try finding location (e.g. City, State)
    location_match = re.search(r"([A-Z][a-zA-Z\s]+,\s*[A-Z]{2})", text)
    location = location_match.group(0) if location_match else "San Francisco, CA"
    
    # Guess title
    job_title = "Software Engineer"
    for line in lines[:5]:
        if any(keyword in line.lower() for keyword in ["engineer", "developer", "architect", "manager", "analyst"]):
            job_title = line
            break

    # Extracted skills (look for common keywords)
    detected_skills = []
    common_skills = [
        "python", "javascript", "typescript", "react", "vue", "angular", "node", "express", "fastapi", "django",
        "rust", "go", "java", "c++", "docker", "kubernetes", "aws", "gcp", "azure", "sql", "postgresql", "mysql",
        "sqlite", "mongodb", "redis", "html", "css", "git", "scrum", "agile", "machine learning", "pandas", "numpy"
    ]
    for skill in common_skills:
        # Match word boundaries
        if re.search(r"\b" + re.escape(skill) + r"\b", text.lower()):
            # Capitalize properly
            cap_map = {"python": "Python", "javascript": "JavaScript", "typescript": "TypeScript", "react": "React", 
                       "vue": "Vue.js", "angular": "Angular", "node": "Node.js", "fastapi": "FastAPI", "django": "Django", 
                       "rust": "Rust", "go": "Go", "java": "Java", "docker": "Docker", "kubernetes": "Kubernetes", "aws": "AWS", 
                       "gcp": "GCP", "sql": "SQL", "postgresql": "PostgreSQL", "redis": "Redis", "git": "Git", "scrum": "Scrum"}
            detected_skills.append(cap_map.get(skill, skill.capitalize()))
            
    if not detected_skills:
        detected_skills = ["Software Engineering", "Problem Solving", "Web Technologies"]

    # Dummy experience, education, projects for fallback matching structural formats
    experience = [
        {
            "id": "exp-parsed-1",
            "title": job_title,
            "company": "Tech Innovations Inc.",
            "date": "2023 - Present",
            "location": location,
            "description": "• Extracted and parsed career experience records successfully.\n• Managed core technical stack and optimized internal processes."
        }
    ]
    
    education = [
        {
            "id": "edu-parsed-1",
            "degree": "Bachelor of Science in Computer Science",
            "school": "State University",
            "date": "2019 - 2023",
            "gpa": "3.8 / 4.0"
        }
    ]

    return {
        "fullname": fullname,
        "jobTitle": job_title,
        "email": email,
        "phone": phone,
        "location": location,
        "website": "",
        "linkedin": linkedin,
        "github": github,
        "avatar": "",
        "summary": f"Aspiring and performance-focused professional offering core strengths in software engineering and web integrations. Experienced in delivering critical features and operating technical setups.",
        "skills": detected_skills[:12],
        "experience": experience,
        "education": education,
        "projects": [],
        "certifications": []
    }

async def do_ai_parse(text: str) -> dict:
    api_key = os.getenv("GEMINI_API_KEY")
    
    # If no key, run offline local parser immediately
    if not api_key:
        parsed_data = parse_resume_offline_fallback(text)
        return {"resume": parsed_data, "source": "local_regex_parser"}
        
    system_prompt = (
        "You are an expert ATS resume parser. Your task is to analyze the provided raw, unstructured resume text "
        "and parse it into a clean, valid JSON object that fits the specified schema. "
        "Adhere to these rules strictly:\n"
        "1. Identify the candidate's name, email, phone, location, links, career summary, skills, work experience, "
        "education, projects, and certifications.\n"
        "2. Keep the JSON keys and nested objects strictly matching the exact layout below.\n"
        "3. Output ONLY valid JSON. Do not wrap the JSON in markdown formatting (no ```json code blocks), write comments, "
        "or output introductory text. Your response must be parsed directly by json.loads() in Python.\n\n"
        
        "Target JSON Format:\n"
        "{\n"
        '  "fullname": "...",\n'
        '  "jobTitle": "...",\n'
        '  "email": "...",\n'
        '  "phone": "...",\n'
        '  "location": "...",\n'
        '  "website": "...",\n'
        '  "linkedin": "...",\n'
        '  "github": "...",\n'
        '  "summary": "...",\n'
        '  "skills": ["Skill1", "Skill2", ...],\n'
        '  "experience": [\n'
        '    {"id": "exp-1", "title": "Job Title", "company": "Company Name", "date": "Active Dates", "location": "City, State", "description": "Bullet points"}\n'
        '  ],\n'
        '  "education": [\n'
        '    {"id": "edu-1", "degree": "Degree acquired", "school": "School Name", "date": "Dates", "gpa": "GPA"}\n'
        '  ],\n'
        '  "projects": [\n'
        '    {"id": "proj-1", "title": "Project Title", "technologies": "Languages used", "link": "link", "description": "Details"}\n'
        '  ],\n'
        '  "certifications": [\n'
        '    {"id": "cert-1", "name": "Certificate Title", "issuer": "Issuer", "date": "Year"}\n'
        '  ]\n'
        "}\n\n"
        "Unstructured Resume Text to Parse:\n"
        f"{text}"
    )
    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = {"contents": [{"parts": [{"text": system_prompt}]}]}
    
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(url, json=payload, timeout=15.0)
            
        if response.status_code != 200:
            # Fallback
            return {"resume": parse_resume_offline_fallback(text), "source": "local_regex_parser_http_error"}
            
        res_data = response.json()
        raw_output = res_data["candidates"][0]["content"]["parts"][0]["text"].strip()
        
        # Strip markdown syntax if Gemini ignores instructions
        if raw_output.startswith("```"):
            # Strip first line and last line
            raw_output = re.sub(r"^```[a-zA-Z]*\n", "", raw_output)
            raw_output = re.sub(r"\n```$", "", raw_output)
            raw_output = raw_output.strip()
            
        parsed_json = json.loads(raw_output)
        
        # Inject standard UUIDs/IDs for elements that don't have them
        for item_type in ["experience", "education", "projects", "certifications"]:
            if item_type in parsed_json and isinstance(parsed_json[item_type], list):
                for idx, item in enumerate(parsed_json[item_type]):
                    if not item.get("id"):
                        prefix = "exp" if item_type == "experience" else "edu" if item_type == "education" else "proj" if item_type == "projects" else "cert"
                        item["id"] = f"{prefix}-parsed-{idx + 1}"
                        
        return {"resume": parsed_json, "source": "gemini_api"}
    except Exception as e:
        print(f"Exception during parse: {str(e)}")
        return {"resume": parse_resume_offline_fallback(text), "source": f"local_regex_parser_error: {str(e)}"}

@app.post("/api/parse-resume")
async def parse_resume(req: ParseRequest):
    return await do_ai_parse(req.text)

@app.post("/api/parse-resume-file")
async def parse_resume_file(file: UploadFile = File(...)):
    filename = file.filename.lower()
    content = await file.read()
    
    extracted_text = ""
    if filename.endswith(".txt"):
        try:
            extracted_text = content.decode("utf-8")
        except UnicodeDecodeError:
            try:
                extracted_text = content.decode("latin-1")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Failed to read text file: {str(e)}")
                
    elif filename.endswith(".pdf"):
        try:
            import pypdf
            from io import BytesIO
            reader = pypdf.PdfReader(BytesIO(content))
            pages_text = []
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    pages_text.append(page_text)
            extracted_text = "\n".join(pages_text)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to extract text from PDF: {str(e)}")
            
    elif filename.endswith(".docx"):
        try:
            import docx
            from io import BytesIO
            doc = docx.Document(BytesIO(content))
            paras = [p.text for p in doc.paragraphs if p.text]
            for table in doc.tables:
                for row in table.rows:
                    row_text = " ".join(cell.text for cell in row.cells if cell.text)
                    if row_text:
                        paras.append(row_text)
            extracted_text = "\n".join(paras)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to extract text from Word document: {str(e)}")
            
    else:
        raise HTTPException(status_code=400, detail="Unsupported file format. Please upload a .pdf, .docx, or .txt file.")
        
    if not extracted_text.strip():
        raise HTTPException(status_code=400, detail="No readable text found in the uploaded file.")
        
    return await do_ai_parse(extracted_text)

# --- SQLITE DATABASE APIs (SECURED & OWNER-FILTERED) ---

@app.get("/api/resumes")
def api_load_all(authorization: Optional[str] = Header(None)):
    user_id = get_current_user_id(authorization)
    try:
        return load_resumes(user_id)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to load resume drafts: {str(e)}"
        )

@app.get("/api/resumes/{resume_id}")
def api_get_one(resume_id: str, authorization: Optional[str] = Header(None)):
    user_id = get_current_user_id(authorization)
    resume = get_resume(resume_id, user_id)
    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Draft not found or access forbidden."
        )
    return resume

@app.post("/api/resumes")
def api_save(req: ResumeSaveRequest, authorization: Optional[str] = Header(None)):
    user_id = get_current_user_id(authorization)
    # Ensure request body user_id aligns with active header session
    active_user_id = user_id or req.user_id
    try:
        return save_resume(req.id, active_user_id, req.title, req.data)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save resume draft: {str(e)}"
        )

@app.delete("/api/resumes/{resume_id}")
def api_delete(resume_id: str, authorization: Optional[str] = Header(None)):
    user_id = get_current_user_id(authorization)
    res = delete_resume(resume_id, user_id)
    
    if res["status"] == "forbidden":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=res["message"]
        )
    elif res["status"] == "not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Draft not found."
        )
    return res

# --- SERVING FRONTEND ---
FRONTEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

if os.path.exists(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
else:
    @app.get("/")
    def no_frontend():
        return {"message": "FastAPI is running. Create frontend/ to serve interface."}
