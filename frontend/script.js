/**
 * AI-Resumify — Premium Resume Builder Client Script
 * Implements real-time compilation, AI text typing, local SQLite CRUD actions,
 * user authentication gating, landing view switches, and AI resume parsing uploads.
 */

// ==========================================================================
// STATE MANAGEMENT & DEFAULT STATE
// ==========================================================================
let resumeState = {
    id: "default-id-" + Date.now(),
    user_id: null,
    title: "Draft Resume - Alexander Wright",
    fullname: "Alexander Wright",
    jobTitle: "Senior Full Stack Engineer",
    email: "alexander.wright@tech.io",
    phone: "+1 (415) 555-2671",
    location: "San Francisco, CA",
    website: "https://alexwright.dev",
    linkedin: "linkedin.com/in/alexwright-dev",
    github: "github.com/alexwright-dev",
    avatar: "", // Base64 data URL
    summary: "Experienced and results-oriented Senior Full Stack Engineer with over 6 years of expertise building highly scalable cloud solutions, robust RESTful APIs, and beautiful responsive user interfaces. Passionate about software architecture, engineering standards, and developer productivity.",
    skills: ["Python", "FastAPI", "React", "TypeScript", "Docker", "AWS (S3/EC2/RDS)", "PostgreSQL", "System Architecture", "CI/CD Pipelines", "Agile Methodologies"],
    experience: [
        {
            id: "exp-1",
            title: "Senior Software Engineer",
            company: "CloudVortex Systems",
            date: "2023 - Present",
            location: "San Francisco, CA",
            description: "• Architected high-throughput microservices handling 50M+ weekly API calls using FastAPI and Python.\n• Led front-end migration from legacy AngularJS to React/TypeScript, improving rendering performance by 40%.\n• Devised automated CI/CD pipelines on GitLab, reducing engineering deployment times from 45 minutes to 8 minutes."
        },
        {
            id: "exp-2",
            title: "Full Stack Developer",
            company: "Novatech Solutions",
            date: "2020 - 2023",
            location: "Austin, TX",
            description: "• Engineered robust full-stack features using Django, PostgreSQL, and Vue.js for an enterprise SaaS product.\n• Optimized database query structures and schema indexing, decreasing dashboard latency by 35%.\n• Collaborated within a cross-functional Scrum team of 8 engineers to ship weekly production sprint cycles."
        }
    ],
    education: [
        {
            id: "edu-1",
            degree: "Master of Science in Computer Science",
            school: "Stanford University",
            date: "2018 - 2020",
            gpa: "3.85 / 4.00"
        },
        {
            id: "edu-2",
            degree: "Bachelor of Science in Software Engineering",
            school: "University of Texas at Austin",
            date: "2014 - 2018",
            gpa: "3.91 / 4.00"
        }
    ],
    projects: [
        {
            id: "proj-1",
            title: "CoreStore: Distributed Key-Value Store",
            technologies: "Rust, gRPC, Raft Consensus",
            link: "github.com/alexwright-dev/corestore",
            description: "Created a fault-tolerant, high-performance distributed key-value store leveraging Raft consensus. Engineered using Rust to guarantee memory safety and high concurrency workloads."
        },
        {
            id: "proj-2",
            title: "VividBoard: Collab Kanban SaaS",
            technologies: "React, Node.js, WebSockets, Redis",
            link: "https://vividboard.io",
            description: "Built a collaborative, real-time board system supporting simultaneous edits. Utilized WebSockets for active syncing and Redis memory cache to handle state lock synchronization."
        }
    ],
    certifications: [
        {
            id: "cert-1",
            name: "AWS Certified Solutions Architect – Professional",
            issuer: "Amazon Web Services (AWS)",
            date: "2024"
        },
        {
            id: "cert-2",
            name: "Certified ScrumMaster (CSM)",
            issuer: "Scrum Alliance",
            date: "2021"
        }
    ],
    template: "modern",
    palette: "navy"
};

// Authentication state keys
let currentUser = null;
let userToken = null;

// ==========================================================================
// INITIALIZATION & DOM SELECTIONS
// ==========================================================================
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

function initApp() {
    // Form and element listeners setup
    setupTabs();
    setupSyncListeners();
    setupSkillsManager();
    setupDynamicLists();
    setupPhotoUploader();
    setupAIgenerator();
    setupControlsAndPDF();
    setupDatabaseSync();
    
    // Auth & Navigation Setup
    setupViewsNavigation();
    setupAuthPortal();
    setupResumeParserWidgets();
    
    // Check local session tokens
    checkActiveUserSession();
    
    // Initial UI and preview sync
    populateFormFromState();
    renderAllFormDynamicLists(); // FIX: Call dynamic lists on load immediately so elements are editable!
    renderResumePaper();
}

// ==========================================================================
// STAGE VIEWS SWITCHER NAVIGATION
// ==========================================================================
function setupViewsNavigation() {
    const startBtn = document.getElementById("btn-landing-start");
    const logoTrigger = document.getElementById("logo-home-trigger");
    const signInBtn = document.getElementById("btn-header-signin");
    const guestBtn = document.getElementById("btn-auth-guest");
    
    const showLanding = () => {
        showView("landing");
    };
    
    const showAuth = () => {
        showView("auth");
    };
    
    startBtn.addEventListener("click", () => {
        if (currentUser) {
            showView("workspace");
        } else {
            showView("auth");
        }
    });
    
    logoTrigger.addEventListener("click", showLanding);
    signInBtn.addEventListener("click", showAuth);
    
    guestBtn.addEventListener("click", () => {
        currentUser = null;
        userToken = null;
        resumeState.user_id = null;
        
        // Hide auth items, show basic database actions as guest drafts
        document.getElementById("header-db-actions").classList.remove("hidden");
        document.getElementById("btn-header-signin").classList.remove("hidden");
        document.getElementById("header-user-badge").classList.add("hidden");
        
        showView("workspace");
        loadDraftList(); // Load guest resumes (if any)
        showToast("Accessing workspace as Guest.");
    });
}

function showView(viewName) {
    const views = ["landing", "auth", "workspace"];
    views.forEach(v => {
        const el = document.getElementById(`view-${v}`);
        if (v === viewName) {
            el.classList.remove("hidden");
        } else {
            el.classList.add("hidden");
        }
    });
    
    // Adjust header layout based on view
    const signInBtn = document.getElementById("btn-header-signin");
    const dbActions = document.getElementById("header-db-actions");
    
    if (viewName === "landing") {
        if (currentUser) {
            signInBtn.classList.add("hidden");
            dbActions.classList.remove("hidden");
        } else {
            signInBtn.classList.remove("hidden");
            dbActions.classList.add("hidden");
        }
    } 
    else if (viewName === "auth") {
        signInBtn.classList.add("hidden");
        dbActions.classList.add("hidden");
    }
    else if (viewName === "workspace") {
        if (currentUser) {
            signInBtn.classList.add("hidden");
            dbActions.classList.remove("hidden");
        } else {
            signInBtn.classList.remove("hidden");
            dbActions.classList.remove("hidden"); // still show save/load for guest usage
        }
    }
}

// ==========================================================================
// TABS NAVIGATION SYSTEM
// ==========================================================================
function setupTabs() {
    const tabButtons = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll(".form-tab-content");
    
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const tabId = btn.getAttribute("data-tab");
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            tabContents.forEach(content => {
                content.classList.remove("active");
                if (content.id === `tab-${tabId}`) {
                    content.classList.add("active");
                }
            });
        });
    });
}

// ==========================================================================
// FORM DATA SYNC ENGINE
// ==========================================================================
function setupSyncListeners() {
    const syncFields = [
        { inId: "in-fullname", stateKey: "fullname" },
        { inId: "in-title", stateKey: "jobTitle" },
        { inId: "in-email", stateKey: "email" },
        { inId: "in-phone", stateKey: "phone" },
        { inId: "in-location", stateKey: "location" },
        { inId: "in-website", stateKey: "website" },
        { inId: "in-linkedin", stateKey: "linkedin" },
        { inId: "in-github", stateKey: "github" },
        { inId: "in-summary", stateKey: "summary" }
    ];
    
    syncFields.forEach(field => {
        const inputEl = document.getElementById(field.inId);
        if (inputEl) {
            inputEl.addEventListener("input", (e) => {
                resumeState[field.stateKey] = e.target.value;
                syncTextToPreview(field.stateKey, e.target.value);
            });
        }
    });
}

function syncTextToPreview(stateKey, value) {
    if (stateKey === "fullname") {
        const el = document.getElementById("pv-fullname");
        if (el) el.textContent = value;
        const initials = value.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
        const placeholder = document.getElementById("preview-avatar-placeholder");
        if (placeholder) placeholder.textContent = initials || "ME";
    } 
    else if (stateKey === "jobTitle") {
        const el = document.getElementById("pv-title");
        if (el) el.textContent = value;
    }
    else if (stateKey === "summary") {
        const el = document.getElementById("pv-summary");
        if (el) el.textContent = value;
    }
    else {
        const contactMap = {
            email: "pv-email",
            phone: "pv-phone",
            location: "pv-location",
            website: "pv-website",
            linkedin: "pv-linkedin",
            github: "pv-github"
        };
        
        const pvId = contactMap[stateKey];
        if (pvId) {
            const el = document.getElementById(pvId);
            const parentLi = document.getElementById(`${pvId}-item`);
            
            if (el) el.textContent = value;
            
            if (parentLi) {
                if (value.trim() === "") {
                    parentLi.classList.add("hidden");
                } else {
                    parentLi.classList.remove("hidden");
                }
            }
        }
    }
}

function populateFormFromState() {
    document.getElementById("in-fullname").value = resumeState.fullname || "";
    document.getElementById("in-title").value = resumeState.jobTitle || "";
    document.getElementById("in-email").value = resumeState.email || "";
    document.getElementById("in-phone").value = resumeState.phone || "";
    document.getElementById("in-location").value = resumeState.location || "";
    document.getElementById("in-website").value = resumeState.website || "";
    document.getElementById("in-linkedin").value = resumeState.linkedin || "";
    document.getElementById("in-github").value = resumeState.github || "";
    document.getElementById("in-summary").value = resumeState.summary || "";
    
    // AI Panel setup
    document.getElementById("ai-title").value = resumeState.jobTitle || "";
    
    // Load skills
    renderSkillsTags();
    
    // Image loading with safe null-checks
    const previewImg = document.getElementById("preview-avatar");
    const previewPlac = document.getElementById("preview-avatar-placeholder");
    const circle = document.getElementById("photo-preview-circle");
    const btnRemove = document.getElementById("btn-remove-photo");
    
    if (resumeState.avatar) {
        if (previewImg) {
            previewImg.src = resumeState.avatar;
            previewImg.classList.remove("hidden");
        }
        if (previewPlac) {
            previewPlac.classList.add("hidden");
        }
        if (circle) circle.innerHTML = `<img src="${resumeState.avatar}" alt="Avatar">`;
        if (btnRemove) btnRemove.classList.remove("hidden");
    } else {
        if (previewImg) {
            previewImg.src = "";
            previewImg.classList.add("hidden");
        }
        if (previewPlac) {
            previewPlac.classList.remove("hidden");
        }
        if (circle) circle.innerHTML = `<i class="fa-solid fa-user-plus"></i>`;
        if (btnRemove) btnRemove.classList.add("hidden");
    }
}

// ==========================================================================
// PHOTO UPLOAD CONTROLS
// ==========================================================================
function setupPhotoUploader() {
    const inputEl = document.getElementById("input-avatar");
    const circle = document.getElementById("photo-preview-circle");
    const btnRemove = document.getElementById("btn-remove-photo");
    
    inputEl.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        if (file.size > 1024 * 1024) {
            showToast("Photo must be smaller than 1MB.", "error");
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (event) => {
            const base64Str = event.target.result;
            resumeState.avatar = base64Str;
            
            circle.innerHTML = `<img src="${base64Str}" alt="Avatar">`;
            btnRemove.classList.remove("hidden");
            
            const previewImg = document.getElementById("preview-avatar");
            const previewPlac = document.getElementById("preview-avatar-placeholder");
            if (previewImg && previewPlac) {
                previewImg.src = base64Str;
                previewImg.classList.remove("hidden");
                previewPlac.classList.add("hidden");
            }
            renderResumePaper();
            showToast("Profile photo uploaded!");
        };
        reader.readAsDataURL(file);
    });
    
    btnRemove.addEventListener("click", () => {
        resumeState.avatar = "";
        inputEl.value = "";
        circle.innerHTML = `<i class="fa-solid fa-user-plus"></i>`;
        btnRemove.classList.add("hidden");
        
        const previewImg = document.getElementById("preview-avatar");
        const previewPlac = document.getElementById("preview-avatar-placeholder");
        if (previewImg && previewPlac) {
            previewImg.src = "";
            previewImg.classList.add("hidden");
            previewPlac.classList.remove("hidden");
        }
        renderResumePaper();
        showToast("Profile photo removed.");
    });
}

// ==========================================================================
// SKILLS INVENTORY SYSTEM
// ==========================================================================
function setupSkillsManager() {
    const inputEl = document.getElementById("in-skill-input");
    const btnAdd = document.getElementById("btn-add-skill");
    
    const handleAdd = () => {
        const val = inputEl.value.trim();
        if (!val) return;
        
        const newSkills = val.split(",").map(s => s.trim()).filter(s => s.length > 0);
        newSkills.forEach(skill => {
            if (!resumeState.skills.includes(skill)) {
                resumeState.skills.push(skill);
            }
        });
        inputEl.value = "";
        renderSkillsTags();
        renderResumePaper();
        showToast(`Added ${newSkills.length} skill(s)`);
    };
    
    btnAdd.addEventListener("click", handleAdd);
    inputEl.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleAdd();
        }
    });
}

function renderSkillsTags() {
    const container = document.getElementById("skills-tags-container");
    container.innerHTML = "";
    
    if (resumeState.skills.length === 0) {
        container.innerHTML = `<span class="no-drafts" style="padding: 0; min-height: 0;">No skills added yet.</span>`;
        return;
    }
    
    resumeState.skills.forEach(skill => {
        const chip = document.createElement("div");
        chip.className = "skill-chip";
        chip.innerHTML = `${skill} <i class="fa-solid fa-check" style="font-size: 0.75rem;"></i>`;
        chip.addEventListener("click", () => {
            resumeState.skills = resumeState.skills.filter(s => s !== skill);
            renderSkillsTags();
            renderResumePaper();
            showToast(`Removed skill: ${skill}`);
        });
        container.appendChild(chip);
    });
}

// ==========================================================================
// DYNAMIC COMPONENT LISTS (Experience, Education, Projects, Certs)
// ==========================================================================
function setupDynamicLists() {
    document.getElementById("btn-add-experience").addEventListener("click", () => {
        const newExp = {
            id: "exp-" + Date.now(),
            title: "",
            company: "",
            date: "",
            location: "",
            description: ""
        };
        resumeState.experience.push(newExp);
        renderExperienceFormCards();
        renderResumePaper();
    });
    
    document.getElementById("btn-add-education").addEventListener("click", () => {
        const newEdu = {
            id: "edu-" + Date.now(),
            degree: "",
            school: "",
            date: "",
            gpa: ""
        };
        resumeState.education.push(newEdu);
        renderEducationFormCards();
        renderResumePaper();
    });
    
    document.getElementById("btn-add-project").addEventListener("click", () => {
        const newProj = {
            id: "proj-" + Date.now(),
            title: "",
            technologies: "",
            link: "",
            description: ""
        };
        resumeState.projects.push(newProj);
        renderProjectsFormCards();
        renderResumePaper();
    });
    
    document.getElementById("btn-add-certification").addEventListener("click", () => {
        const newCert = {
            id: "cert-" + Date.now(),
            name: "",
            issuer: "",
            date: ""
        };
        resumeState.certifications.push(newCert);
        renderCertificationsFormCards();
        renderResumePaper();
    });
}

function renderExperienceFormCards() {
    const list = document.getElementById("experience-list");
    list.innerHTML = "";
    
    resumeState.experience.forEach((exp, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <button type="button" class="card-remove-btn" title="Remove Job"><i class="fa-regular fa-trash-can"></i></button>
            <div class="dynamic-card-title"><i class="fa-regular fa-briefcase"></i> Job Position #${index + 1}</div>
            
            <div class="form-grid">
                <div class="form-group">
                    <label>Job Title</label>
                    <input type="text" value="${exp.title || ''}" class="exp-title-input" placeholder="e.g. Senior Backend Engineer">
                </div>
                <div class="form-group">
                    <label>Company Name</label>
                    <input type="text" value="${exp.company || ''}" class="exp-company-input" placeholder="e.g. Acme Corp">
                </div>
                <div class="form-group">
                    <label>Dates Active</label>
                    <input type="text" value="${exp.date || ''}" class="exp-date-input" placeholder="e.g. Jun 2023 - Present">
                </div>
                <div class="form-group">
                    <label>Location</label>
                    <input type="text" value="${exp.location || ''}" class="exp-location-input" placeholder="e.g. New York, NY">
                </div>
                <div class="form-group col-span-2" style="margin-bottom: 0;">
                    <label>Description / Core Achievements</label>
                    <textarea rows="4" class="exp-desc-input" placeholder="• Achieved X by doing Y">${exp.description || ''}</textarea>
                </div>
            </div>
        `;
        
        card.querySelector(".card-remove-btn").addEventListener("click", () => {
            resumeState.experience = resumeState.experience.filter(item => item.id !== exp.id);
            renderExperienceFormCards();
            renderResumePaper();
            showToast("Experience block removed.");
        });
        
        const syncInputs = [
            { class: "exp-title-input", key: "title" },
            { class: "exp-company-input", key: "company" },
            { class: "exp-date-input", key: "date" },
            { class: "exp-location-input", key: "location" },
            { class: "exp-desc-input", key: "description" }
        ];
        
        syncInputs.forEach(sync => {
            card.querySelector(`.${sync.class}`).addEventListener("input", (e) => {
                exp[sync.key] = e.target.value;
                renderResumePaper();
            });
        });
        
        list.appendChild(card);
    });
}

function renderEducationFormCards() {
    const list = document.getElementById("education-list");
    list.innerHTML = "";
    
    resumeState.education.forEach((edu, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <button type="button" class="card-remove-btn" title="Remove Education"><i class="fa-regular fa-trash-can"></i></button>
            <div class="dynamic-card-title"><i class="fa-solid fa-graduation-cap"></i> Education Specialty #${index + 1}</div>
            
            <div class="form-grid">
                <div class="form-group col-span-2">
                    <label>Degree / Certificate Title</label>
                    <input type="text" value="${edu.degree || ''}" class="edu-degree-input" placeholder="e.g. B.S. in Computer Science">
                </div>
                <div class="form-group col-span-2">
                    <label>School or University Name</label>
                    <input type="text" value="${edu.school || ''}" class="edu-school-input" placeholder="e.g. Boston University">
                </div>
                <div class="form-group">
                    <label>Year / Dates Active</label>
                    <input type="text" value="${edu.date || ''}" class="edu-date-input" placeholder="e.g. 2018 - 2022">
                </div>
                <div class="form-group">
                    <label>GPA / Class Rank</label>
                    <input type="text" value="${edu.gpa || ''}" class="edu-gpa-input" placeholder="e.g. 3.8 / 4.0">
                </div>
            </div>
        `;
        
        card.querySelector(".card-remove-btn").addEventListener("click", () => {
            resumeState.education = resumeState.education.filter(item => item.id !== edu.id);
            renderEducationFormCards();
            renderResumePaper();
            showToast("Education block removed.");
        });
        
        const syncInputs = [
            { class: "edu-degree-input", key: "degree" },
            { class: "edu-school-input", key: "school" },
            { class: "edu-date-input", key: "date" },
            { class: "edu-gpa-input", key: "gpa" }
        ];
        
        syncInputs.forEach(sync => {
            card.querySelector(`.${sync.class}`).addEventListener("input", (e) => {
                edu[sync.key] = e.target.value;
                renderResumePaper();
            });
        });
        
        list.appendChild(card);
    });
}

function renderProjectsFormCards() {
    const list = document.getElementById("projects-list");
    list.innerHTML = "";
    
    resumeState.projects.forEach((proj, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <button type="button" class="card-remove-btn" title="Remove Project"><i class="fa-regular fa-trash-can"></i></button>
            <div class="dynamic-card-title"><i class="fa-solid fa-diagram-project"></i> Project Showcase #${index + 1}</div>
            
            <div class="form-grid">
                <div class="form-group">
                    <label>Project Title</label>
                    <input type="text" value="${proj.title || ''}" class="proj-title-input" placeholder="e.g. Chat Engine">
                </div>
                <div class="form-group">
                    <label>Technologies Used</label>
                    <input type="text" value="${proj.technologies || ''}" class="proj-tech-input" placeholder="e.g. Python, WebSocket">
                </div>
                <div class="form-group col-span-2">
                    <label>Project Link / Repository</label>
                    <input type="text" value="${proj.link || ''}" class="proj-link-input" placeholder="e.g. github.com/username/project">
                </div>
                <div class="form-group col-span-2" style="margin-bottom: 0;">
                    <label>Project Description</label>
                    <textarea rows="3" class="proj-desc-input" placeholder="Built distributed chat network...">${proj.description || ''}</textarea>
                </div>
            </div>
        `;
        
        card.querySelector(".card-remove-btn").addEventListener("click", () => {
            resumeState.projects = resumeState.projects.filter(item => item.id !== proj.id);
            renderProjectsFormCards();
            renderResumePaper();
            showToast("Project block removed.");
        });
        
        const syncInputs = [
            { class: "proj-title-input", key: "title" },
            { class: "proj-tech-input", key: "technologies" },
            { class: "proj-link-input", key: "link" },
            { class: "proj-desc-input", key: "description" }
        ];
        
        syncInputs.forEach(sync => {
            card.querySelector(`.${sync.class}`).addEventListener("input", (e) => {
                proj[sync.key] = e.target.value;
                renderResumePaper();
            });
        });
        
        list.appendChild(card);
    });
}

function renderCertificationsFormCards() {
    const list = document.getElementById("certifications-list");
    list.innerHTML = "";
    
    resumeState.certifications.forEach((cert, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <button type="button" class="card-remove-btn" title="Remove Award"><i class="fa-regular fa-trash-can"></i></button>
            <div class="dynamic-card-title"><i class="fa-regular fa-award"></i> Certificate / Honor #${index + 1}</div>
            
            <div class="form-grid">
                <div class="form-group col-span-2">
                    <label>Certification Name</label>
                    <input type="text" value="${cert.name || ''}" class="cert-name-input" placeholder="e.g. AWS Solutions Architect">
                </div>
                <div class="form-group">
                    <label>Issuing Institution</label>
                    <input type="text" value="${cert.issuer || ''}" class="cert-issuer-input" placeholder="e.g. Amazon Web Services">
                </div>
                <div class="form-group">
                    <label>Year Received</label>
                    <input type="text" value="${cert.date || ''}" class="cert-date-input" placeholder="e.g. 2024">
                </div>
            </div>
        `;
        
        card.querySelector(".card-remove-btn").addEventListener("click", () => {
            resumeState.certifications = resumeState.certifications.filter(item => item.id !== cert.id);
            renderCertificationsFormCards();
            renderResumePaper();
            showToast("Award block removed.");
        });
        
        const syncInputs = [
            { class: "cert-name-input", key: "name" },
            { class: "cert-issuer-input", key: "issuer" },
            { class: "cert-date-input", key: "date" }
        ];
        
        syncInputs.forEach(sync => {
            card.querySelector(`.${sync.class}`).addEventListener("input", (e) => {
                cert[sync.key] = e.target.value;
                renderResumePaper();
            });
        });
        
        list.appendChild(card);
    });
}

function renderAllFormDynamicLists() {
    renderExperienceFormCards();
    renderEducationFormCards();
    renderProjectsFormCards();
    renderCertificationsFormCards();
}

// ==========================================================================
// GEMINI AI INTEGRATION
// ==========================================================================
function setupAIgenerator() {
    const btn = document.getElementById("btn-generate-ai");
    const aiBtnContent = btn.querySelector(".ai-btn-content");
    const aiBtnLoader = btn.querySelector(".ai-btn-loader");
    
    btn.addEventListener("click", async () => {
        const titleVal = document.getElementById("ai-title").value.trim() || resumeState.jobTitle;
        const expVal = document.getElementById("ai-exp-level").value;
        const focusVal = document.getElementById("ai-focus").value.trim();
        
        if (resumeState.skills.length === 0) {
            showToast("Please add some skills in the Skills Tab first to generate a contextual summary.", "error");
            document.querySelector("[data-tab='skills']").click();
            return;
        }
        
        btn.disabled = true;
        aiBtnContent.classList.add("hidden");
        aiBtnLoader.classList.remove("hidden");
        
        try {
            const response = await fetch("/api/generate-summary", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    skills: resumeState.skills,
                    title: titleVal,
                    experience_level: expVal,
                    additional_info: focusVal
                })
            });
            
            if (!response.ok) throw new Error("API failed");
            
            const data = await response.json();
            const generatedText = data.summary;
            const source = data.source;
            
            typewriterText("in-summary", "pv-summary", generatedText, () => {
                resumeState.summary = generatedText;
                const label = document.getElementById("summary-source-indicator");
                if (source === "gemini_api") {
                    label.innerHTML = `<i class="fa-solid fa-circle-check"></i> Generated by Gemini AI`;
                    label.className = "summary-meta-indicator ai-gen";
                    showToast("AI summary generated successfully!");
                } else {
                    label.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Offline Synthesizer`;
                    label.className = "summary-meta-indicator";
                    showToast("Offline summary generated.");
                }
            });
        } catch (err) {
            console.error(err);
            showToast("Failed to communicate with AI endpoint.", "error");
        } finally {
            btn.disabled = false;
            aiBtnContent.classList.remove("hidden");
            aiBtnLoader.classList.add("hidden");
        }
    });
}

function typewriterText(inputElementId, previewElementId, fullText, callback) {
    const inputEl = document.getElementById(inputElementId);
    const previewEl = document.getElementById(previewElementId);
    
    inputEl.value = "";
    if (previewEl) previewEl.textContent = "";
    
    let index = 0;
    const typingSpeed = 10;
    
    function type() {
        if (index < fullText.length) {
            const char = fullText[index];
            inputEl.value += char;
            if (previewEl) previewEl.textContent += char;
            index++;
            setTimeout(type, typingSpeed);
        } else {
            if (callback) callback();
        }
    }
    type();
}

// ==========================================================================
// RESUME COMPILING & RENDERING SYSTEM (DYNAMIC HTML TEMPLATES)
// ==========================================================================
function renderResumePaper() {
    const paper = document.getElementById("resume-paper");
    paper.className = `resume-paper template-${resumeState.template} color-${resumeState.palette}`;
    
    const getSkillsHTML = (layout) => {
        if (!resumeState.skills || resumeState.skills.length === 0) return "<p class='pv-sub-title'>No skills entered</p>";
        if (layout === "sidebar") {
            return resumeState.skills.map(s => `<span>${s}</span>`).join("");
        } else if (layout === "professional") {
            return resumeState.skills.map(s => `<span class="prof-skill-tag">${s}</span>`).join("");
        } else {
            return `<p class="pv-sub-title" style="font-weight: 500;">${resumeState.skills.join(" &nbsp;•&nbsp; ")}</p>`;
        }
    };
    
    const getExperienceHTML = () => {
        if (!resumeState.experience || resumeState.experience.length === 0) {
            return "<p class='pv-sub-title'>No experience added yet.</p>";
        }
        return resumeState.experience.map(exp => `
            <div class="pv-stack-item">
                <div class="pv-stack-header">
                    <span class="pv-stack-title">${exp.title || "Job Position"}</span>
                    <span class="pv-stack-date">${exp.date || ""}</span>
                </div>
                <div class="pv-stack-meta">
                    <span class="pv-stack-company">${exp.company || ""}</span>
                    ${exp.location ? ` | <span class="pv-stack-loc">${exp.location}</span>` : ""}
                </div>
                ${exp.description ? `<p class="pv-stack-desc">${exp.description}</p>` : ""}
            </div>
        `).join("");
    };
    
    const getEducationHTML = () => {
        if (!resumeState.education || resumeState.education.length === 0) {
            return "<p class='pv-sub-title'>No academic history added yet.</p>";
        }
        return resumeState.education.map(edu => `
            <div class="pv-stack-item">
                <div class="pv-stack-header">
                    <span class="pv-stack-title">${edu.degree || "Degree"}</span>
                    <span class="pv-stack-date">${edu.date || ""}</span>
                </div>
                <div class="pv-stack-meta">
                    <span class="pv-stack-company">${edu.school || ""}</span>
                    ${edu.gpa ? ` | <span class="pv-stack-loc">GPA: ${edu.gpa}</span>` : ""}
                </div>
            </div>
        `).join("");
    };
    
    const getProjectsHTML = () => {
        if (!resumeState.projects || resumeState.projects.length === 0) {
            return "<p class='pv-sub-title'>No projects added yet.</p>";
        }
        return resumeState.projects.map(proj => `
            <div class="pv-stack-item">
                <div class="pv-stack-header">
                    <span class="pv-stack-title">
                        ${proj.title || "Project Title"}
                        ${proj.link ? `<a href="https://${proj.link}" target="_blank" class="pv-stack-item-project-link"><i class="fa-solid fa-arrow-up-right-from-square"></i> link</a>` : ""}
                    </span>
                </div>
                <div class="pv-stack-meta" style="margin-bottom: 2px;">
                    <span class="pv-stack-company">${proj.technologies || ""}</span>
                </div>
                ${proj.description ? `<p class="pv-stack-desc">${proj.description}</p>` : ""}
            </div>
        `).join("");
    };
    
    const getCertificationsHTML = () => {
        if (!resumeState.certifications || resumeState.certifications.length === 0) {
            return "<p class='pv-sub-title'>No awards or certifications listed.</p>";
        }
        return resumeState.certifications.map(cert => `
            <div class="pv-stack-item">
                <div class="pv-stack-header">
                    <span class="pv-stack-title">${cert.name || "Award Name"}</span>
                    <span class="pv-stack-date">${cert.date || ""}</span>
                </div>
                <div class="pv-stack-meta">
                    <span class="pv-stack-company">${cert.issuer || ""}</span>
                </div>
            </div>
        `).join("");
    };
    
    if (resumeState.template === "modern") {
        const initials = resumeState.fullname ? resumeState.fullname.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase() : "ME";
        paper.innerHTML = `
            <div class="template-layout-modern-grid" id="layout-root">
                <aside class="modern-sidebar">
                    <div class="modern-avatar-box" id="preview-avatar-container">
                        ${resumeState.avatar ? `<img src="${resumeState.avatar}" alt="Avatar" id="preview-avatar">` : `<div class="avatar-placeholder" id="preview-avatar-placeholder">${initials || "ME"}</div>`}
                    </div>
                    
                    <div class="sidebar-section">
                        <h3 class="sidebar-title">Contact</h3>
                        <ul class="sidebar-contact-list">
                            ${resumeState.phone ? `<li id="pv-phone-item"><i class="fa-solid fa-phone"></i> <span>${resumeState.phone}</span></li>` : ""}
                            ${resumeState.email ? `<li id="pv-email-item"><i class="fa-solid fa-envelope"></i> <span>${resumeState.email}</span></li>` : ""}
                            ${resumeState.location ? `<li id="pv-location-item"><i class="fa-solid fa-location-dot"></i> <span>${resumeState.location}</span></li>` : ""}
                            ${resumeState.website ? `<li id="pv-website-item"><i class="fa-solid fa-globe"></i> <span>${resumeState.website.replace(/^https?:\/\//, "")}</span></li>` : ""}
                            ${resumeState.linkedin ? `<li id="pv-linkedin-item"><i class="fa-brands fa-linkedin"></i> <span>${resumeState.linkedin}</span></li>` : ""}
                            ${resumeState.github ? `<li id="pv-github-item"><i class="fa-brands fa-github"></i> <span>${resumeState.github}</span></li>` : ""}
                        </ul>
                    </div>
                    
                    <div class="sidebar-section">
                        <h3 class="sidebar-title">Skills</h3>
                        <div class="sidebar-skills-grid">
                            ${getSkillsHTML("sidebar")}
                        </div>
                    </div>
                </aside>
                
                <article class="modern-main">
                    <header class="modern-header">
                        <h1 id="pv-fullname">${resumeState.fullname || ""}</h1>
                        <h2 id="pv-title">${resumeState.jobTitle || ""}</h2>
                        <div class="modern-header-divider"></div>
                    </header>
                    
                    ${resumeState.summary ? `
                    <section class="modern-section">
                        <p id="pv-summary">${resumeState.summary}</p>
                    </section>
                    ` : ""}
                    
                    <section class="modern-section">
                        <h3 class="section-title">Work Experience</h3>
                        <div class="section-items-stack">
                            ${getExperienceHTML()}
                        </div>
                    </section>
                    
                    <section class="modern-section">
                        <h3 class="section-title">Key Projects</h3>
                        <div class="section-items-stack">
                            ${getProjectsHTML()}
                        </div>
                    </section>

                    <section class="modern-section">
                        <h3 class="section-title">Education</h3>
                        <div class="section-items-stack">
                            ${getEducationHTML()}
                        </div>
                    </section>
                    
                    <section class="modern-section">
                        <h3 class="section-title">Certifications & Awards</h3>
                        <div class="section-items-stack">
                            ${getCertificationsHTML()}
                        </div>
                    </section>
                </article>
            </div>
        `;
    } 
    else if (resumeState.template === "professional") {
        paper.innerHTML = `
            <div class="template-layout-professional" id="layout-root">
                <header class="prof-header">
                    <h1 id="pv-fullname">${resumeState.fullname || ""}</h1>
                    <h2 id="pv-title">${resumeState.jobTitle || ""}</h2>
                    
                    <div class="prof-meta">
                        ${resumeState.phone ? `<span class="prof-meta-item"><i class="fa-solid fa-phone"></i> <span>${resumeState.phone}</span></span>` : ""}
                        ${resumeState.email ? `<span class="prof-meta-item"><i class="fa-solid fa-envelope"></i> <span>${resumeState.email}</span></span>` : ""}
                        ${resumeState.location ? `<span class="prof-meta-item"><i class="fa-solid fa-location-dot"></i> <span>${resumeState.location}</span></span>` : ""}
                        ${resumeState.website ? `<span class="prof-meta-item"><i class="fa-solid fa-globe"></i> <span>${resumeState.website.replace(/^https?:\/\//, "")}</span></span>` : ""}
                        ${resumeState.linkedin ? `<span class="prof-meta-item"><i class="fa-brands fa-linkedin"></i> <span>${resumeState.linkedin}</span></span>` : ""}
                        ${resumeState.github ? `<span class="prof-meta-item"><i class="fa-brands fa-github"></i> <span>${resumeState.github}</span></span>` : ""}
                    </div>
                </header>
                
                ${resumeState.summary ? `
                <section class="prof-section">
                    <p id="pv-summary">${resumeState.summary}</p>
                </section>
                ` : ""}
                
                <section class="prof-section">
                    <h3 class="section-title">Skills Inventory</h3>
                    <div class="prof-skills-container">
                        ${getSkillsHTML("professional")}
                    </div>
                </section>
                
                <section class="prof-section">
                    <h3 class="section-title">Work Experience</h3>
                    <div class="section-items-stack">
                        ${getExperienceHTML()}
                    </div>
                </section>
                
                <section class="prof-section">
                    <h3 class="section-title">Key Projects</h3>
                    <div class="section-items-stack">
                        ${getProjectsHTML()}
                    </div>
                </section>

                <section class="prof-section">
                    <h3 class="section-title">Education</h3>
                    <div class="section-items-stack">
                        ${getEducationHTML()}
                    </div>
                </section>
                
                <section class="prof-section">
                    <h3 class="section-title">Certifications & Accolades</h3>
                    <div class="section-items-stack">
                        ${getCertificationsHTML()}
                    </div>
                </section>
            </div>
        `;
    } 
    else if (resumeState.template === "minimal") {
        paper.innerHTML = `
            <div class="template-layout-minimal" id="layout-root">
                <header class="minimal-header">
                    <div>
                        <h1 id="pv-fullname">${resumeState.fullname || ""}</h1>
                        <h2 id="pv-title">${resumeState.jobTitle || ""}</h2>
                    </div>
                    <div class="minimal-meta-stack">
                        ${resumeState.phone ? `<span>${resumeState.phone}</span>` : ""}
                        ${resumeState.email ? `<span>${resumeState.email}</span>` : ""}
                        ${resumeState.location ? `<span>${resumeState.location}</span>` : ""}
                        ${resumeState.website ? `<a href="${resumeState.website}" target="_blank">${resumeState.website.replace(/^https?:\/\//, "")}</a>` : ""}
                        ${resumeState.linkedin ? `<span>${resumeState.linkedin}</span>` : ""}
                        ${resumeState.github ? `<span>${resumeState.github}</span>` : ""}
                    </div>
                </header>
                
                ${resumeState.summary ? `
                <section class="minimal-section">
                    <h3 class="section-title">About Me</h3>
                    <div class="minimal-section-content">
                        <p id="pv-summary" style="font-size: 0.95rem;">${resumeState.summary}</p>
                    </div>
                </section>
                ` : ""}
                
                <section class="minimal-section">
                    <h3 class="section-title">Capabilities</h3>
                    <div class="minimal-section-content">
                        ${getSkillsHTML("minimal")}
                    </div>
                </section>
                
                <section class="minimal-section">
                    <h3 class="section-title">Experience</h3>
                    <div class="minimal-section-content">
                        ${getExperienceHTML()}
                    </div>
                </section>
                
                <section class="minimal-section">
                    <h3 class="section-title">Showcases</h3>
                    <div class="minimal-section-content">
                        ${getProjectsHTML()}
                    </div>
                </section>

                <section class="minimal-section">
                    <h3 class="section-title">Studies</h3>
                    <div class="minimal-section-content">
                        ${getEducationHTML()}
                    </div>
                </section>
                
                <section class="minimal-section">
                    <h3 class="section-title">Awards</h3>
                    <div class="minimal-section-content">
                        ${getCertificationsHTML()}
                    </div>
                </section>
            </div>
        `;
    }
}

// ==========================================================================
// CONTROLS & PDF GENERATION MODULE
// ==========================================================================
function setupControlsAndPDF() {
    const btnTheme = document.getElementById("theme-toggle");
    btnTheme.addEventListener("click", () => {
        const doc = document.documentElement;
        const currentTheme = doc.getAttribute("data-theme");
        
        if (currentTheme === "dark") {
            doc.setAttribute("data-theme", "light");
            btnTheme.innerHTML = `<i class="fa-solid fa-sun"></i>`;
            showToast("Switched to Light Editor Theme");
        } else {
            doc.setAttribute("data-theme", "dark");
            btnTheme.innerHTML = `<i class="fa-solid fa-moon"></i>`;
            showToast("Switched to Dark Editor Theme");
        }
    });
    
    const swatches = document.querySelectorAll(".swatch-btn");
    swatches.forEach(swatch => {
        swatch.addEventListener("click", () => {
            swatches.forEach(s => s.classList.remove("active"));
            swatch.classList.add("active");
            
            const color = swatch.getAttribute("data-color");
            resumeState.palette = color;
            renderResumePaper();
            showToast(`Switched color palette to ${color.toUpperCase()}`);
        });
    });
    
    const selectTemplate = document.getElementById("select-template");
    selectTemplate.addEventListener("change", (e) => {
        const template = e.target.value;
        resumeState.template = template;
        renderResumePaper();
        showToast(`Template layout swapped to ${template.toUpperCase()}`);
    });
    
    const btnDownload = document.getElementById("btn-download-pdf");
    btnDownload.addEventListener("click", () => {
        const element = document.getElementById("resume-paper");
        const opt = {
            margin:       0,
            filename:     `${(resumeState.fullname || "my").toLowerCase().replace(/\s+/g, "_")}_resume.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, letterRendering: true },
            jsPDF:        { unit: 'pt', format: 'a4', orientation: 'portrait' }
        };
        
        showToast("Generating high-fidelity PDF, please wait...");
        btnDownload.disabled = true;
        
        html2pdf().set(opt).from(element).save()
            .then(() => {
                showToast("PDF Resume Downloaded!");
            })
            .catch(err => {
                console.error(err);
                showToast("Failed to export PDF.", "error");
            })
            .finally(() => {
                btnDownload.disabled = false;
            });
    });
    
    // 5. Preview Zoom Slider Controller
    const zoomSlider = document.getElementById("preview-zoom");
    const zoomValue = document.getElementById("zoom-value");
    const paper = document.getElementById("resume-paper");
    
    const applyZoom = (zoom) => {
        if (!zoomValue || !paper) return;
        zoomValue.textContent = `${Math.round(zoom * 100)}%`;
        paper.style.transform = `scale(${zoom})`;
        
        // Adjust the container height dynamically to prevent giant empty margins under the scaled paper
        const scaledHeight = 1123 * zoom;
        paper.parentElement.style.height = `${scaledHeight + 40}px`;
    };
    
    zoomSlider.addEventListener("input", (e) => {
        applyZoom(parseFloat(e.target.value));
    });
    
    // Run initial applyZoom to match default 75% value on load
    applyZoom(0.75);
}

// ==========================================================================
// BACKEND SQLITE DRAFTS PERSISTENCE (GET/POST/DELETE APIs)
// ==========================================================================
function setupDatabaseSync() {
    const btnSave = document.getElementById("btn-save-db");
    const btnManage = document.getElementById("btn-manage-db");
    const dropdown = document.getElementById("saved-resumes-list");
    
    const modal = document.getElementById("save-modal");
    const modalClose = document.getElementById("btn-close-save-modal");
    const modalCancel = document.getElementById("btn-cancel-save");
    const modalConfirm = document.getElementById("btn-confirm-save-db");
    const modalTitleInput = document.getElementById("db-draft-title");
    
    btnSave.addEventListener("click", () => {
        modalTitleInput.value = resumeState.title || `Resume - ${resumeState.fullname || "Draft"}`;
        modal.classList.remove("hidden");
        modalTitleInput.focus();
    });
    
    const closeModal = () => {
        modal.classList.add("hidden");
    };
    
    modalClose.addEventListener("click", closeModal);
    modalCancel.addEventListener("click", closeModal);
    
    modalConfirm.addEventListener("click", async () => {
        const titleVal = modalTitleInput.value.trim();
        if (!titleVal) {
            showToast("Draft title cannot be empty.", "error");
            return;
        }
        
        resumeState.title = titleVal;
        
        // Inject current user_id token if active
        resumeState.user_id = userToken;
        
        try {
            const headers = { "Content-Type": "application/json" };
            if (userToken) {
                headers["Authorization"] = `Bearer ${userToken}`;
            }
            
            const response = await fetch("/api/resumes", {
                method: "POST",
                headers: headers,
                body: JSON.stringify({
                    id: resumeState.id,
                    user_id: userToken,
                    title: titleVal,
                    data: resumeState
                })
            });
            
            if (!response.ok) throw new Error("DB Error");
            
            closeModal();
            showToast(`Draft "${titleVal}" saved successfully.`);
            loadDraftList();
        } catch (err) {
            console.error(err);
            showToast("Could not save draft to database.", "error");
        }
    });
    
    btnManage.addEventListener("click", (e) => {
        e.stopPropagation();
        dropdown.classList.toggle("show");
    });
    
    document.addEventListener("click", () => {
        dropdown.classList.remove("show");
    });
    
    dropdown.addEventListener("click", (e) => {
        e.stopPropagation();
    });
}

async function loadDraftList() {
    const listEl = document.getElementById("dropdown-items");
    listEl.innerHTML = "";
    
    try {
        const headers = {};
        if (userToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
        }
        
        const response = await fetch("/api/resumes", { headers: headers });
        if (!response.ok) throw new Error("HTTP error");
        
        const list = await response.json();
        
        if (list.length === 0) {
            listEl.innerHTML = `<span class="no-drafts">No drafts saved yet.</span>`;
            return;
        }
        
        list.forEach(item => {
            const dateStr = new Date(item.updated_at).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            
            const div = document.createElement("div");
            div.className = "saved-resume-item";
            div.innerHTML = `
                <div class="resume-item-info">
                    <span class="resume-item-title">${item.title}</span>
                    <span class="resume-item-date">${dateStr}</span>
                </div>
                <button class="resume-item-delete" title="Delete Draft"><i class="fa-regular fa-trash-can"></i></button>
            `;
            
            div.addEventListener("click", () => {
                loadResumeDraft(item.id);
                document.getElementById("saved-resumes-list").classList.remove("show");
            });
            
            div.querySelector(".resume-item-delete").addEventListener("click", (e) => {
                e.stopPropagation();
                deleteResumeDraft(item.id, item.title);
            });
            
            listEl.appendChild(div);
        });
    } catch (err) {
        console.error(err);
        listEl.innerHTML = `<span class="no-drafts" style="color: #ef4444;"><i class="fa-solid fa-circle-exclamation"></i> Error connecting to database</span>`;
    }
}

async function loadResumeDraft(id) {
    try {
        showToast("Loading resume draft...");
        const headers = {};
        if (userToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
        }
        
        const response = await fetch(`/api/resumes/${id}`, { headers: headers });
        if (!response.ok) throw new Error("Error loading draft");
        
        const draft = await response.json();
        resumeState = draft.data;
        resumeState.id = draft.id;
        
        populateFormFromState();
        renderAllFormDynamicLists();
        renderResumePaper();
        
        document.getElementById("select-template").value = resumeState.template;
        const swatches = document.querySelectorAll(".swatch-btn");
        swatches.forEach(s => {
            s.classList.remove("active");
            if (s.getAttribute("data-color") === resumeState.palette) {
                s.classList.add("active");
            }
        });
        
        showToast(`Draft "${draft.title}" loaded successfully!`);
    } catch (err) {
        console.error(err);
        showToast("Failed to load selected resume draft.", "error");
    }
}

async function deleteResumeDraft(id, title) {
    if (!confirm(`Are you sure you want to permanently delete "${title}"?`)) return;
    
    try {
        const headers = {};
        if (userToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
        }
        
        const response = await fetch(`/api/resumes/${id}`, {
            method: "DELETE",
            headers: headers
        });
        
        if (!response.ok) throw new Error("Delete failed");
        
        showToast(`Draft "${title}" deleted.`);
        loadDraftList();
        
        if (resumeState.id === id) {
            resumeState.id = "fresh-id-" + Date.now();
        }
    } catch (err) {
        console.error(err);
        showToast("Could not delete draft.", "error");
    }
}

// ==========================================================================
// USER ACCOUNTS & SESSION CONTROLS
// ==========================================================================
function setupAuthPortal() {
    const tabLogin = document.getElementById("tab-login-btn");
    const tabRegister = document.getElementById("tab-register-btn");
    const formLogin = document.getElementById("form-login");
    const formRegister = document.getElementById("form-register");
    
    // Toggle active tab buttons
    tabLogin.addEventListener("click", () => {
        tabLogin.classList.add("active");
        tabRegister.classList.remove("active");
        formLogin.classList.add("active-form");
        formRegister.classList.remove("active-form");
    });
    
    tabRegister.addEventListener("click", () => {
        tabRegister.classList.add("active");
        tabLogin.classList.remove("active");
        formRegister.classList.add("active-form");
        formLogin.classList.remove("active-form");
    });
    
    // Password toggles setup (eye icon)
    const pwToggles = document.querySelectorAll(".btn-password-toggle");
    pwToggles.forEach(toggle => {
        toggle.addEventListener("click", () => {
            const inputEl = toggle.previousElementSibling;
            if (inputEl.type === "password") {
                inputEl.type = "text";
                toggle.innerHTML = `<i class="fa-regular fa-eye-slash"></i>`;
            } else {
                inputEl.type = "password";
                toggle.innerHTML = `<i class="fa-regular fa-eye"></i>`;
            }
        });
    });
    
    // Handle Registration
    formRegister.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fullname = document.getElementById("register-name").value.trim();
        const email = document.getElementById("register-email").value.trim();
        const password = document.getElementById("register-password").value;
        
        try {
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fullname, email, password })
            });
            
            const data = await response.json();
            if (!response.ok) {
                showToast(data.detail || "Registration failed.", "error");
                return;
            }
            
            // Set User Session
            setUserSession(data.user, data.token);
            showToast(`Account created! Welcome, ${data.user.fullname}.`);
            showView("workspace");
        } catch (err) {
            console.error(err);
            showToast("Server communication error during sign up.", "error");
        }
    });
    
    // Handle Login
    formLogin.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("login-email").value.trim();
        const password = document.getElementById("login-password").value;
        
        try {
            const response = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });
            
            const data = await response.json();
            if (!response.ok) {
                showToast(data.detail || "Authentication failed.", "error");
                return;
            }
            
            setUserSession(data.user, data.token);
            showToast(`Welcome back, ${data.user.fullname}!`);
            showView("workspace");
        } catch (err) {
            console.error(err);
            showToast("Server communication error during login.", "error");
        }
    });
    
    // Header user menu dropdown toggles
    const avatar = document.getElementById("header-user-avatar");
    const userMenu = document.getElementById("user-menu-dropdown");
    
    avatar.addEventListener("click", (e) => {
        e.stopPropagation();
        userMenu.classList.toggle("show");
    });
    
    document.addEventListener("click", () => {
        userMenu.classList.remove("show");
    });
    
    userMenu.addEventListener("click", (e) => e.stopPropagation());
    
    // Sign out button
    document.getElementById("btn-user-signout").addEventListener("click", () => {
        currentUser = null;
        userToken = null;
        localStorage.removeItem("userToken");
        localStorage.removeItem("userProfile");
        
        resumeState.user_id = null;
        
        document.getElementById("header-user-badge").classList.add("hidden");
        document.getElementById("btn-header-signin").classList.remove("hidden");
        document.getElementById("header-db-actions").classList.add("hidden");
        
        userMenu.classList.remove("show");
        showView("landing");
        showToast("Signed out successfully.");
    });
}

async function setUserSession(user, token) {
    currentUser = user;
    userToken = token;
    
    // Store locally for page refresh persistence
    localStorage.setItem("userToken", token);
    localStorage.setItem("userProfile", JSON.stringify(user));
    
    resumeState.user_id = token;
    
    // Update Header DOM
    document.getElementById("btn-header-signin").classList.add("hidden");
    
    const initials = user.fullname.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
    const avatar = document.getElementById("header-user-avatar");
    avatar.textContent = initials;
    document.getElementById("header-user-badge").classList.remove("hidden");
    document.getElementById("header-db-actions").classList.remove("hidden");
    document.getElementById("user-dropdown-name").textContent = user.fullname;
    
    // Sync draft list
    await loadDraftList();

    // Auto-load latest user draft or initialize a clean personalized state
    try {
        const headers = {};
        if (userToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
        }
        
        const response = await fetch("/api/resumes", { headers: headers });
        if (response.ok) {
            const list = await response.json();
            if (list && list.length > 0) {
                // Sort list by updated_at descending to get the most recent one
                list.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
                const latestResume = list[0];
                await loadResumeDraft(latestResume.id);
            } else {
                // Initialize clean user resume prefilled with account details
                resumeState = {
                    id: "fresh-id-" + Date.now(),
                    user_id: user.id,
                    title: `Resume - ${user.fullname}`,
                    fullname: user.fullname,
                    jobTitle: "",
                    email: user.email,
                    phone: "",
                    location: "",
                    website: "",
                    linkedin: "",
                    github: "",
                    avatar: "",
                    summary: "",
                    skills: [],
                    experience: [],
                    education: [],
                    projects: [],
                    certifications: [],
                    template: "modern",
                    palette: "navy"
                };
                populateFormFromState();
                renderAllFormDynamicLists();
                renderResumePaper();
            }
        }
    } catch (err) {
        console.error("Error auto-loading resume draft:", err);
    }
}

async function checkActiveUserSession() {
    const localToken = localStorage.getItem("userToken");
    const localProfile = localStorage.getItem("userProfile");
    
    if (localToken && localProfile) {
        try {
            // Verify token actively with backend
            const response = await fetch("/api/auth/me", {
                headers: { "Authorization": `Bearer ${localToken}` }
            });
            
            if (response.ok) {
                const verifiedUser = await response.json();
                setUserSession(verifiedUser, localToken);
                // Go straight to editor if page is loaded fresh but active session exists!
                showView("workspace");
            } else {
                // Token invalid or expired
                localStorage.removeItem("userToken");
                localStorage.removeItem("userProfile");
            }
        } catch (err) {
            // Server offline / network issues, fallback to local variables
            console.warn("Session verification warning:", err);
            const user = JSON.parse(localProfile);
            setUserSession(user, localToken);
            showView("workspace");
        }
    }
}

// ==========================================================================
// DRAFTS JSON IMPORT & GEMINI AI RESUME PARSING CONTROLS
// ==========================================================================
function setupResumeParserWidgets() {
    const modal = document.getElementById("parser-modal");
    const openBtn = document.getElementById("btn-open-parser");
    const landingParseBtn = document.getElementById("btn-landing-parse-trigger");
    const closeBtn = document.getElementById("btn-close-parser-modal");
    const cancelBtn = document.getElementById("btn-close-parser");
    
    const tabJsonBtn = document.getElementById("tab-upload-json-btn");
    const tabTextBtn = document.getElementById("tab-upload-text-btn");
    const contentJson = document.getElementById("parser-tab-json");
    const contentText = document.getElementById("parser-tab-text");
    
    // Show Modal toggles
    const openParser = () => {
        modal.classList.remove("hidden");
    };
    
    const closeParser = () => {
        modal.classList.add("hidden");
    };
    
    openBtn.addEventListener("click", openParser);
    landingParseBtn.addEventListener("click", () => {
        openParser();
    });
    
    closeBtn.addEventListener("click", closeParser);
    cancelBtn.addEventListener("click", closeParser);
    
    // Parser Tab Swapping
    tabJsonBtn.addEventListener("click", () => {
        tabJsonBtn.classList.add("active");
        tabTextBtn.classList.remove("active");
        contentJson.classList.add("active");
        contentText.classList.remove("active");
    });
    
    tabTextBtn.addEventListener("click", () => {
        tabTextBtn.classList.add("active");
        tabJsonBtn.classList.remove("active");
        contentText.classList.add("active");
        contentJson.classList.remove("active");
    });
    
    // --- PART A: JSON DRAFT UPLOADING / DRAG-ZONE ---
    const jsonDropZone = document.getElementById("json-drop-zone");
    const jsonFileInput = document.getElementById("input-json-file");
    
    jsonDropZone.addEventListener("click", () => jsonFileInput.click());
    
    jsonDropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        jsonDropZone.classList.add("dragover");
    });
    
    jsonDropZone.addEventListener("dragleave", () => {
        jsonDropZone.classList.remove("dragover");
    });
    
    jsonDropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        jsonDropZone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file) handleJSONfileRead(file);
    });
    
    jsonFileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) handleJSONfileRead(file);
    });
    
    function handleJSONfileRead(file) {
        if (!file.name.endsWith(".json")) {
            showToast("Invalid file type. Please upload a .json file.", "error");
            return;
        }
        
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const data = JSON.parse(event.target.result);
                
                // Quick validation
                if (!data.fullname || !data.skills) {
                    showToast("JSON schema does not match valid resume structures.", "error");
                    return;
                }
                
                // Import state
                resumeState = data;
                resumeState.id = "imported-id-" + Date.now();
                resumeState.user_id = userToken;
                
                populateFormFromState();
                renderAllFormDynamicLists();
                renderResumePaper();
                
                closeParser();
                showView("workspace");
                showToast(`Resume JSON Draft imported!`);
            } catch (err) {
                console.error(err);
                showToast("Failed to parse JSON file content.", "error");
            }
        };
        reader.readAsText(file);
    }
    
    // --- PART B: PDF/DOCX/TXT FILE DRAG-ZONE & AI PARSING ---
    const resumeDropZone = document.getElementById("resume-drop-zone");
    const resumeFileInput = document.getElementById("input-resume-file");
    const resumeFileInfo = document.getElementById("resume-file-info");
    const resumeFileName = document.getElementById("resume-file-name");
    const resumeFileSize = document.getElementById("resume-file-size");
    const resumeFileIcon = document.getElementById("resume-file-icon");
    const btnRemoveResumeFile = document.getElementById("btn-remove-resume-file");
    const parserTextArea = document.getElementById("parser-raw-text");
    
    let selectedResumeFile = null;
    
    resumeDropZone.addEventListener("click", () => resumeFileInput.click());
    
    resumeDropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        resumeDropZone.classList.add("dragover");
    });
    
    resumeDropZone.addEventListener("dragleave", () => {
        resumeDropZone.classList.remove("dragover");
    });
    
    resumeDropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        resumeDropZone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file) handleResumeFileSelect(file);
    });
    
    resumeFileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) handleResumeFileSelect(file);
    });
    
    function handleResumeFileSelect(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!["pdf", "docx", "txt"].includes(ext)) {
            showToast("Invalid file type. Please upload a .pdf, .docx, or .txt file.", "error");
            return;
        }
        
        selectedResumeFile = file;
        
        // Show info card
        resumeFileName.textContent = file.name;
        
        // Format size
        const sizeKB = Math.round(file.size / 1024);
        resumeFileSize.textContent = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
        
        // Set icon based on extension
        if (ext === "pdf") {
            resumeFileIcon.innerHTML = `<i class="fa-solid fa-file-pdf" style="color: #ef4444;"></i>`;
        } else if (ext === "docx") {
            resumeFileIcon.innerHTML = `<i class="fa-solid fa-file-word" style="color: #3b82f6;"></i>`;
        } else {
            resumeFileIcon.innerHTML = `<i class="fa-solid fa-file-lines" style="color: #10b981;"></i>`;
        }
        
        resumeFileInfo.classList.remove("hidden");
        
        // Visual indicator in textarea
        if (ext === "txt") {
            const reader = new FileReader();
            reader.onload = (event) => {
                parserTextArea.value = event.target.result;
            };
            reader.readAsText(file);
        } else {
            parserTextArea.value = "";
            parserTextArea.placeholder = `Resume loaded: ${file.name}. Click 'Structure with Gemini AI' to extract and parse.`;
            parserTextArea.disabled = true;
        }
        
        showToast(`Loaded ${file.name}`);
    }
    
    btnRemoveResumeFile.addEventListener("click", (e) => {
        e.stopPropagation();
        selectedResumeFile = null;
        resumeFileInput.value = "";
        resumeFileInfo.classList.add("hidden");
        parserTextArea.disabled = false;
        parserTextArea.placeholder = "Alexander Wright\nEmail: alexander.wright@tech.io\nPhone: +1 (415) 555-2671\n\nSUMMARY:\nExperienced Senior Full Stack Engineer...";
        parserTextArea.value = "";
        showToast("Resume file removed.");
    });
    
    // Triggers FastAPI Parse-Resume endpoint
    const parseBtn = document.getElementById("btn-parse-resume-ai");
    const btnText = parseBtn.querySelector(".parse-btn-content");
    const btnLoader = parseBtn.querySelector(".parse-btn-loader");
    
    parseBtn.addEventListener("click", async () => {
        const textVal = parserTextArea.value.trim();
        
        if (!selectedResumeFile && !textVal) {
            showToast("Please upload a file or paste your resume text to parse.", "error");
            return;
        }
        
        parseBtn.disabled = true;
        btnText.classList.add("hidden");
        btnLoader.classList.remove("hidden");
        
        try {
            let response;
            if (selectedResumeFile) {
                // Uploading a binary file via Multipart FormData
                const formData = new FormData();
                formData.append("file", selectedResumeFile);
                
                response = await fetch("/api/parse-resume-file", {
                    method: "POST",
                    body: formData
                });
            } else {
                // Uploading plain text via JSON
                response = await fetch("/api/parse-resume", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text: textVal })
                });
            }
            
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.detail || "Parse error");
            }
            
            const data = await response.json();
            const parsedResume = data.resume;
            const source = data.source;
            
            // Integrate into state
            resumeState = parsedResume;
            resumeState.id = "parsed-id-" + Date.now();
            resumeState.user_id = userToken;
            
            // Re-populate and compile preview
            populateFormFromState();
            renderAllFormDynamicLists();
            renderResumePaper();
            
            // Clear selections
            selectedResumeFile = null;
            resumeFileInput.value = "";
            resumeFileInfo.classList.add("hidden");
            parserTextArea.disabled = false;
            parserTextArea.placeholder = "Alexander Wright\nEmail: alexander.wright@tech.io\nPhone: +1 (415) 555-2671\n\nSUMMARY:\nExperienced Senior Full Stack Engineer...";
            parserTextArea.value = "";
            
            closeParser();
            showView("workspace");
            
            if (source === "gemini_api") {
                showToast("Resume parsed successfully by Gemini AI!");
            } else {
                showToast("Offline local regex-based parsing completed.", "warning");
            }
            
        } catch (err) {
            console.error(err);
            showToast(err.message || "Failed to parse resume using AI endpoint.", "error");
        } finally {
            parseBtn.disabled = false;
            btnText.classList.remove("hidden");
            btnLoader.classList.add("hidden");
        }
    });
}

// ==========================================================================
// TOAST NOTIFICATIONS HELPER
// ==========================================================================
function showToast(message, type = "success") {
    const toast = document.getElementById("toast");
    const toastMsg = document.getElementById("toast-message");
    
    toastMsg.textContent = message;
    
    if (type === "error") {
        toast.className = "toast error";
        toast.querySelector("i").className = "fa-solid fa-circle-exclamation";
    } else if (type === "warning") {
        toast.className = "toast";
        toast.querySelector("i").className = "fa-solid fa-circle-exclamation";
        toast.style.borderLeftColor = "#f59e0b"; // Amber color
        toast.querySelector("i").style.color = "#f59e0b";
    } else {
        toast.className = "toast";
        toast.querySelector("i").className = "fa-solid fa-circle-check";
        toast.style.borderLeftColor = "#10b981";
        toast.querySelector("i").style.color = "#10b981";
    }
    
    toast.classList.remove("hidden");
    
    if (window.toastTimeout) {
        clearTimeout(window.toastTimeout);
    }
    
    window.toastTimeout = setTimeout(() => {
        toast.classList.add("hidden");
    }, 4000);
}
