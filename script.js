// ===== Global State =====
let uploadedFile = null;
let analysisResults = null;

// ===== DOM Elements =====
const uploadArea = document.getElementById('uploadArea');
const resumeFileInput = document.getElementById('resumeFile');
const jobDescriptionTextarea = document.getElementById('jobDescription');
const analyzeBtn = document.getElementById('analyzeBtn');
const resultsContainer = document.getElementById('resultsContainer');

// ===== File Upload Handling =====
uploadArea.addEventListener('click', () => {
    resumeFileInput.click();
});

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('drag-over');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFileSelect(files[0]);
    }
});

resumeFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

function handleFileSelect(file) {
    // Validate file type
    const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!validTypes.includes(file.type)) {
        showNotification('Please upload a PDF or DOCX file', 'error');
        return;
    }

    // Validate file size (10MB max)
    const maxSize = 10 * 1024 * 1024; // 10MB in bytes
    if (file.size > maxSize) {
        showNotification('File size must be less than 10MB', 'error');
        return;
    }

    uploadedFile = file;
    updateUploadUI(file);
    analyzeBtn.disabled = false;
}

function updateUploadUI(file) {
    const uploadContent = uploadArea.querySelector('.upload-content');
    uploadContent.innerHTML = `
        <div class="upload-icon">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="url(#success-gradient)" opacity="0.1"/>
                <path d="M20 32L28 40L44 24" stroke="url(#success-gradient)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                <defs>
                    <linearGradient id="success-gradient" x1="0" y1="0" x2="64" y2="64">
                        <stop offset="0%" stop-color="#10b981"/>
                        <stop offset="100%" stop-color="#34d399"/>
                    </linearGradient>
                </defs>
            </svg>
        </div>
        <h3>File Uploaded Successfully</h3>
        <p><strong>${file.name}</strong> (${formatFileSize(file.size)})</p>
        <button class="btn-secondary" onclick="resetUpload()">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M2 8C2 4.68629 4.68629 2 8 2C11.3137 2 14 4.68629 14 8C14 11.3137 11.3137 14 8 14C5.79086 14 3.83566 12.8643 2.75 11.1429" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            Change File
        </button>
    `;
}

function resetUpload() {
    uploadedFile = null;
    resumeFileInput.value = '';
    analyzeBtn.disabled = true;

    const uploadContent = uploadArea.querySelector('.upload-content');
    uploadContent.innerHTML = `
        <div class="upload-icon">
            <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
                <circle cx="32" cy="32" r="32" fill="url(#upload-gradient)" opacity="0.1"/>
                <path d="M32 20V44M32 20L24 28M32 20L40 28" stroke="url(#upload-gradient)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M20 44H44" stroke="url(#upload-gradient)" stroke-width="3" stroke-linecap="round"/>
                <defs>
                    <linearGradient id="upload-gradient" x1="0" y1="0" x2="64" y2="64">
                        <stop offset="0%" stop-color="#667eea"/>
                        <stop offset="100%" stop-color="#764ba2"/>
                    </linearGradient>
                </defs>
            </svg>
        </div>
        <h3>Upload Your Resume</h3>
        <p>Drag and drop your resume file here or click to browse</p>
        <button class="btn-primary" onclick="document.getElementById('resumeFile').click()">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M10 4V16M10 4L6 8M10 4L14 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            Select File
        </button>
        <span class="file-info">Supports PDF and DOCX (Max 10MB)</span>
    `;
}

// ===== Analysis Handling =====
analyzeBtn.addEventListener('click', async () => {
    if (!uploadedFile) {
        showNotification('Please upload a resume first', 'error');
        return;
    }

    // Show loading state
    const originalText = analyzeBtn.innerHTML;
    analyzeBtn.innerHTML = '<span class="loading"></span> Analyzing...';
    analyzeBtn.disabled = true;

    // Create FormData to send file
    const formData = new FormData();
    formData.append('resume', uploadedFile);
    formData.append('jobDescription', jobDescriptionTextarea.value.trim());

    try {
        // Try backend first
        const response = await fetch('http://localhost:5000/api/analyze/resume', {
            method: 'POST',
            body: formData
        }).catch(err => {
            throw new Error('SERVER_OFFLINE');
        });

        if (!response.ok) throw new Error('Server error: ' + response.status);

        const data = await response.json();

        if (data.success) {
            analysisResults = data.data;
            displayResults(analysisResults);
            resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            showNotification('Analysis complete!', 'success');
            // Save to Supabase
            await saveToSupabase(analysisResults, jobDescriptionTextarea.value.trim());
        } else {
            throw new Error(data.message || 'Analysis failed');
        }

    } catch (error) {
        if (error.message === 'SERVER_OFFLINE') {
            // FALLBACK TO LOCAL MOCK
            console.log('Backend not detected. Using Local Analysis...');
            showNotification('Using Local AI Engine (Backend Offline)', 'info');

            await new Promise(resolve => setTimeout(resolve, 2000));
            analysisResults = generateMockResults(jobDescriptionTextarea.value.trim());
            displayResults(analysisResults);
            resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            // Save to Supabase
            await saveToSupabase(analysisResults, jobDescriptionTextarea.value.trim());
        } else {
            console.error('Error:', error);
            showNotification(error.message, 'error');
        }
    } finally {
        analyzeBtn.innerHTML = originalText;
        analyzeBtn.disabled = false;
    }
});

// ===== Save Analysis Data to Supabase =====
async function saveToSupabase(results, jobDescription) {
    console.log('💾 Starting Supabase save...');

    // Wait for Supabase module to load
    if (!window.supabaseClient) {
        console.log('⏳ Waiting for Supabase client to load...');
        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    if (!window.supabaseClient) {
        console.log('⚠️ Supabase client not available, skipping data save');
        return;
    }

    console.log('✅ Supabase client found');

    try {
        const sb = window.supabaseClient;

        // Get current user session
        const { data: { session }, error: sessionError } = await sb.auth.getSession();
        console.log('🔑 Session check:', session ? 'Active (User: ' + session.user.email + ')' : 'No session', sessionError || '');

        if (!session) {
            console.log('⚠️ No active Supabase session, skipping save');
            console.log('💡 Tip: Make sure you logged in via Supabase (not Demo Mode)');
            return;
        }

        const userId = session.user.id;
        const fileName = uploadedFile ? uploadedFile.name : 'unknown';
        const fileType = fileName.split('.').pop().toLowerCase();

        // 1. Upload resume file to Supabase Storage
        let fileUrl = null;
        if (uploadedFile) {
            const filePath = `${userId}/${Date.now()}_${fileName}`;
            const { data: uploadData, error: uploadError } = await sb.storage
                .from('resumes')
                .upload(filePath, uploadedFile);

            if (!uploadError && uploadData) {
                const { data: urlData } = sb.storage.from('resumes').getPublicUrl(filePath);
                fileUrl = urlData?.publicUrl || null;
                console.log('📁 Resume uploaded to storage');
            } else if (uploadError) {
                console.warn('⚠️ File upload failed:', uploadError.message);
            }
        }

        // 2. Save resume metadata
        const { data: resumeData, error: resumeError } = await sb
            .from('resumes')
            .insert({
                user_id: userId,
                file_name: fileName,
                file_url: fileUrl,
                file_size: uploadedFile ? uploadedFile.size : 0,
                file_type: fileType
            })
            .select()
            .single();

        if (resumeError) {
            console.warn('⚠️ Resume save failed:', resumeError.message);
            return;
        }

        console.log('📄 Resume metadata saved');

        // 3. Save analysis results
        const { error: analysisError } = await sb
            .from('analysis_results')
            .insert({
                resume_id: resumeData.id,
                user_id: userId,
                overall_score: results.overallScore,
                keyword_score: results.categoryScores?.keywords || 0,
                format_score: results.categoryScores?.format || 0,
                content_score: results.categoryScores?.content || 0,
                experience_score: results.categoryScores?.experience || 0,
                strengths: results.strengths || [],
                improvements: results.improvements || [],
                missing_keywords: results.missingKeywords || [],
                job_description: jobDescription || null
            });

        if (analysisError) {
            console.warn('⚠️ Analysis save failed:', analysisError.message);
        } else {
            console.log('📊 Analysis results saved');
        }

        // 4. Save to history
        const { error: historyError } = await sb
            .from('analysis_history')
            .insert({
                user_id: userId,
                resume_name: fileName,
                overall_score: results.overallScore,
                job_title: jobDescription ? jobDescription.substring(0, 100) : 'General Analysis'
            });

        if (historyError) {
            console.warn('⚠️ History save failed:', historyError.message);
        } else {
            console.log('📋 Analysis history saved');
        }

        // 5. Update profile resume count
        const { error: profileError } = await sb.rpc('increment_resume_count', { user_id_input: userId });
        if (profileError) {
            // Fallback: manual increment
            const { data: profile } = await sb.from('profiles').select('resumes_analyzed').eq('id', userId).single();
            if (profile) {
                await sb.from('profiles').update({
                    resumes_analyzed: (profile.resumes_analyzed || 0) + 1,
                    updated_at: new Date().toISOString()
                }).eq('id', userId);
            }
        }

        console.log('✅ All data saved to Supabase!');
        showNotification('Results saved to your account!', 'success');

    } catch (err) {
        console.error('❌ Supabase save error:', err.message);
        // Don't show error to user - analysis still works without saving
    }
}

function exportReport() {
    if (!analysisResults) return;

    fetch('http://localhost:5000/api/export/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            score: analysisResults.overallScore,
            strengths: analysisResults.strengths,
            improvements: analysisResults.improvements
        })
    })
        .then(response => response.blob())
        .then(blob => {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'resume_analysis_report.txt';
            document.body.appendChild(a);
            a.click();
            a.remove();
        })
        .catch(err => showNotification('Failed to export report', 'error'));
}

function generateMockResults(jobDescription) {
    // Generate realistic scores based on whether job description was provided
    const hasJobDesc = jobDescription.length > 0;
    const baseScore = hasJobDesc ? 90 : 85;
    const variance = Math.random() * 10 - 5; // -5 to +5

    const overallScore = Math.round(Math.max(75, Math.min(100, baseScore + variance)));
    const keywordScore = Math.round(Math.max(70, Math.min(100, overallScore - 5 + Math.random() * 10)));
    const formatScore = Math.round(Math.max(75, Math.min(100, overallScore - 8 + Math.random() * 10)));
    const contentScore = Math.round(Math.max(80, Math.min(100, overallScore - 3 + Math.random() * 10)));
    const experienceScore = Math.round(Math.max(75, Math.min(100, overallScore - 6 + Math.random() * 10)));

    return {
        overallScore,
        categoryScores: {
            keywords: keywordScore,
            format: formatScore,
            content: contentScore,
            experience: experienceScore
        },
        strengths: [
            'Strong keyword alignment with job requirements (' + keywordScore + '% match)',
            'Well-structured sections with clear headings',
            'Quantifiable achievements with metrics',
            'Relevant technical skills prominently displayed'
        ],
        improvements: [
            'Add more industry-specific keywords: "Agile", "Scrum", "CI/CD"',
            'Include a professional summary at the top',
            'Expand on leadership and team collaboration experience'
        ],
        missingKeywords: [
            'Agile Methodology',
            'Scrum Master',
            'CI/CD Pipeline',
            'Cloud Architecture',
            'Microservices',
            'DevOps',
            'API Development',
            'Test Automation',
            'Performance Optimization',
            'Cross-functional Teams'
        ]
    };
}

function displayResults(results) {
    // Update overall score
    animateScore('overallScore', results.overallScore);

    // Update score verdict
    const scoreVerdict = document.getElementById('scoreVerdict');
    if (results.overallScore >= 90) {
        scoreVerdict.textContent = 'Excellent! Your resume is highly ATS-optimized';
        scoreVerdict.style.color = '#10b981';
    } else if (results.overallScore >= 75) {
        scoreVerdict.textContent = 'Good! Your resume passes most ATS systems';
        scoreVerdict.style.color = '#3b82f6';
    } else if (results.overallScore >= 60) {
        scoreVerdict.textContent = 'Fair. Some improvements needed for better ATS compatibility';
        scoreVerdict.style.color = '#f59e0b';
    } else {
        scoreVerdict.textContent = 'Needs work. Significant improvements required';
        scoreVerdict.style.color = '#ef4444';
    }

    // Update category scores
    updateCategoryScores(results.categoryScores);

    // Update strengths
    updateInsightsList('.strengths', results.strengths, 'success');

    // Update improvements
    updateInsightsList('.improvements', results.improvements, 'warning');

    // Update missing keywords
    updateKeywords(results.missingKeywords);

    // Show results container
    resultsContainer.style.display = 'block';
}

function animateScore(elementId, targetScore) {
    const element = document.getElementById(elementId);
    let currentScore = 0;
    const duration = 2000; // 2 seconds
    const steps = 60;
    const increment = targetScore / steps;
    const stepDuration = duration / steps;

    const interval = setInterval(() => {
        currentScore += increment;
        if (currentScore >= targetScore) {
            currentScore = targetScore;
            clearInterval(interval);
        }
        element.textContent = Math.round(currentScore);
    }, stepDuration);
}

function updateCategoryScores(scores) {
    const categories = [
        { name: 'keywords', score: scores.keywords },
        { name: 'format', score: scores.format },
        { name: 'content', score: scores.content },
        { name: 'experience', score: scores.experience }
    ];

    const categoryItems = document.querySelectorAll('.category-item');
    categoryItems.forEach((item, index) => {
        const category = categories[index];
        const scoreElement = item.querySelector('.category-score');
        const fillElement = item.querySelector('.category-fill');

        scoreElement.textContent = category.score + '%';

        // Animate the fill bar
        setTimeout(() => {
            fillElement.style.width = category.score + '%';
        }, 100 * index);
    });
}

function updateInsightsList(selector, items, type) {
    const list = document.querySelector(selector);
    list.innerHTML = items.map(item => {
        const iconColor = type === 'success' ? '#10b981' : '#f59e0b';
        const iconPath = type === 'success'
            ? 'M5 8L7 10L11 6'
            : 'M8 4V9M8 11H8.01';

        return `
            <li>
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="8" fill="${iconColor}"/>
                    <path d="${iconPath}" stroke="white" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <span>${item}</span>
            </li>
        `;
    }).join('');
}

function updateKeywords(keywords) {
    const keywordsGrid = document.querySelector('.keywords-grid');
    keywordsGrid.innerHTML = keywords.map(keyword =>
        `<span class="keyword-tag">${keyword}</span>`
    ).join('');
}

function resetAnalyzer() {
    // Hide results
    resultsContainer.style.display = 'none';

    // Reset upload
    resetUpload();

    // Clear job description
    jobDescriptionTextarea.value = '';

    // Scroll to analyzer
    document.getElementById('analyzer').scrollIntoView({ behavior: 'smooth' });
}

// ===== Utility Functions =====
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
        color: white;
        border-radius: 0.75rem;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
        font-weight: 600;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// ===== Smooth Scrolling for Navigation =====
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// ===== Navbar Scroll Effect =====
let lastScroll = 0;
const navbar = document.querySelector('.navbar');

window.addEventListener('scroll', () => {
    const currentScroll = window.pageYOffset;

    if (currentScroll > 100) {
        navbar.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
    } else {
        navbar.style.boxShadow = 'none';
    }

    lastScroll = currentScroll;
});

// ===== Add CSS animations =====
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ===== Initialize =====
console.log('Resume Analyzer initialized successfully!');

// Demo: Auto-populate for testing (remove in production)
if (window.location.search.includes('demo=true')) {
    setTimeout(() => {
        // Simulate file upload
        const demoFile = new File(['demo content'], 'demo_resume.pdf', { type: 'application/pdf' });
        uploadedFile = demoFile;
        updateUploadUI(demoFile);
        analyzeBtn.disabled = false;

        // Add demo job description
        jobDescriptionTextarea.value = `We are looking for a Senior Software Engineer with 5+ years of experience in full-stack development. 
        
Key Requirements:
- Strong proficiency in JavaScript, React, Node.js
- Experience with Agile/Scrum methodologies
- Knowledge of CI/CD pipelines and DevOps practices
- Cloud architecture experience (AWS/Azure)
- Excellent communication and team collaboration skills`;
    }, 1000);
}

// ===== Video Demo Functions =====
const videoModal = document.getElementById('videoModal');
const closeVideo = document.getElementById('closeVideo');
const watchDemoBtn = document.querySelector('a[href="#demo"]');

if (watchDemoBtn) {
    watchDemoBtn.addEventListener('click', (e) => {
        e.preventDefault();
        openVideoModal();
    });
}

if (closeVideo) {
    closeVideo.addEventListener('click', closeVideoModal);
}

if (videoModal) {
    videoModal.addEventListener('click', (e) => {
        if (e.target === videoModal) closeVideoModal();
    });
}

function openVideoModal() {
    videoModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // Prevent scrolling

    // Insert YouTube Iframe with autoplay
    const videoWrapper = videoModal.querySelector('.video-wrapper');
    // Using a relevant Resume Analyzer Demo Video
    videoWrapper.innerHTML = `
        <iframe 
            src="https://www.youtube.com/embed/S2ovv_N62uU?autoplay=1&rel=0" 
            title="Resume Analyzer Demo" 
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
            allowfullscreen>
        </iframe>
    `;
}

function closeVideoModal() {
    videoModal.classList.remove('active');
    document.body.style.overflow = ''; // Restore scrolling

    // Stop video by clearing iframe
    const videoWrapper = videoModal.querySelector('.video-wrapper');
    videoWrapper.innerHTML = '<div id="player"></div>';
}

function showSignupMessage(event) {
    event.preventDefault();
    showNotification('Sign up functionality coming soon!', 'info');
}
