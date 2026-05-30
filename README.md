# AI-Resumify — Premium AI-Powered Resume Architect

AI-Resumify is a responsive, high-fidelity web application designed to help job seekers and students architect professional resumes quickly and efficiently. Users can input their career credentials, customize visual themes, swap dynamic layouts, utilize the built-in Gemini AI engine to write high-impact career summaries, and save their drafts directly to a backend SQLite database. Resumes can then be instantly exported as pixel-perfect PDF documents ready for job applications.

---

## 🌟 Key Features

1. **Dual-Pane Interactive Editor**: 
   - A modern multi-step editor interface on the left.
   - A real-time, scaled, print-friendly A4 paper preview mockup on the right.
2. **Dynamic Live Compilation**: 
   - As you type in the editor, the document preview reflects the content instantly, including additions and deletions in dynamic lists (Work experience, education, projects, certifications).
3. **Three Layout Templates**:
   - **Modern Layout**: Sleek layout featuring a shaded sidebar, visual avatar support, and crisp column divisions.
   - **Professional Layout**: A classic, centered layout incorporating corporate font hierarchies and bold section dividers.
   - **Minimalist Layout**: High-end minimalist spacing with luxurious typography and clean structural rows.
4. **Intelligent Gemini AI Integration**:
   - Directly calls the `gemini-2.5-flash` model to construct compelling, 2-to-3 sentence career summaries tailored to your skills, target title, and experience.
   - **Intelligent Offline Fallback**: Works perfectly without an API key using a high-quality, local generative synthesis matrix.
5. **High-Fidelity PDF Export**:
   - Compiles the entire A4 canvas into an official PDF document locally using `html2pdf.js`, matching standard dimensions perfectly.
6. **SQLite Draft Persistence**:
   - Save multiple versions or drafts directly to an SQLite database.
   - Manage, load, edit, or delete drafts dynamically using the "My Resumes" dropdown header.
7. **Premium Styling & Dual-Theme UI**:
   - Curated HSL color palette swatches (Navy, Emerald, Indigo, Charcoal).
   - Eye-soothing Dark Mode for late-night editing, and standard crisp Light Mode.

---

## 🛠️ Technology Stack

- **Frontend**: HTML5, Vanilla CSS3 (custom CSS Variables, fluid grids, print layouts), JavaScript (DOM compilation, FileReader, asynchronous Fetch APIs), FontAwesome (icons), `html2pdf.js` (client-side PDF builder).
- **Backend**: FastAPI (Python), Uvicorn (ASGI web server), HTTPX (asynchronous API calls), Pydantic (data schemas).
- **Database**: SQLite3 (lightweight relational database).
- **AI Integration**: Gemini API (`gemini-2.5-flash`).

---

## 📂 Project Architecture

```
resume-builder/
│
├── backend/
│   ├── main.py                # FastAPI main application & static mounting
│   ├── database.py            # SQLite database initialization & helper CRUD
│   ├── schemas.py             # Pydantic schema declarations
│   ├── requirements.txt       # Python package requirements
│   └── database.db            # Local SQLite database (auto-generated)
│
├── frontend/
│   ├── index.html             # Main single-page interface
│   ├── style.css              # Custom Vanilla CSS Design System & styles
│   └── script.js              # Client state, dynamic rendering & API sync
│
├── .gitignore                 # Files excluded from git tracking
└── README.md                  # Professional project documentation
```

---

## 🚀 Installation & Setup Guide

Ensure you have **Python 3.9+** installed on your operating system.

### Step 1: Navigate to Project Backend
Open your terminal and enter the project backend folder:
```bash
cd backend
```

### Step 2: Initialize Virtual Environment & Activate
Create a virtual environment to manage dependencies:
```bash
# Windows
python -m venv .venv
.venv\Scripts\activate

# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

### Step 3: Install Required Dependencies
Install the FastAPI requirements:
```bash
pip install -r requirements.txt
```

### Step 4: Configure Gemini API Key (Optional)
If you wish to use the real Gemini AI model, create a `.env` file inside the `backend` folder and add your Gemini API Key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
```
*(If left unconfigured, the app automatically runs in offline mode using the smart generative synthesizer. This lets you test the app seamlessly immediately!)*

### Step 5: Start the Development Server
Launch the FastAPI uvicorn engine:
```bash
uvicorn main:app --reload
```

The server will initialize the SQLite database (`database.db`) and host the application at:
👉 **`http://127.0.0.1:8000`**

Open this URL in any modern web browser to access your premium resume building workspace!

---

## 📈 Future Enhancements

- **User Authentication**: Implement JWT session-based logins to support multi-user accounts.
- **Interactive Formatting Toolbar**: Add rich-text support (bold, italic, lists) directly inside the textareas.
- **ATS Optimizer Analyzer**: Analyze the completed resume against a job description input to score matching keywords and provide feedback.
- **Custom Section Creator**: Allow users to define custom sections (e.g., Languages, Volunteer Work, Publications) on the fly.
