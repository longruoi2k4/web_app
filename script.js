// --- 0. LOGIC ĐĂNG NHẬP ---
const AUTH = { user: "admin", pass: "admin" };

function handleLogin() {
    const u = document.getElementById('username-input').value;
    const p = document.getElementById('password-input').value;
    const err = document.getElementById('login-error');
    
    if (u === AUTH.user && p === AUTH.pass) {
        document.getElementById('login-overlay').style.display = 'none';
        document.getElementById('main-dashboard').style.display = 'flex';
        checkConnection(); // Bắt đầu kiểm tra ESP32 sau khi vào dashboard
    } else {
        err.style.display = 'block';
        document.getElementById('password-input').value = "";
    }
}

// --- 1. CONFIG & BIẾN TOÀN CỤC ---
const CONFIG = {
    IP: '192.168.36.114',
    PORT_WEB: 80,
    PORT_STREAM: 81
};
const baseHost = `http://${CONFIG.IP}`;
const streamUrl = `${baseHost}:${CONFIG.PORT_STREAM}/stream`;

const streamImg = document.getElementById('stream-img');
const btnStream = document.getElementById('btn-stream');
const txtStatus = document.getElementById('txt-status');
const logMsg = document.getElementById('log-msg');
const connectionBadge = document.getElementById('connection-status');
const historyList = document.getElementById('history-list');

let isStreaming = false;

// --- 2. LOGIC ĐIỀU KHIỂN (GIỮ NGUYÊN) ---
function updateLog(msg, isError = false) {
    logMsg.innerText = msg;
    logMsg.style.color = isError ? '#dc2626' : '#475569';
}

function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString('vi-VN') + ' - ' + now.toLocaleDateString('vi-VN');
}

function toggleStream() {
    if (isStreaming) {
        streamImg.src = "";
        streamImg.style.display = 'none';
        txtStatus.style.display = 'block';
        btnStream.innerText = "BẮT ĐẦU STREAM";
        btnStream.style.background = "#2563eb";
        isStreaming = false;
        updateLog("Đã dừng luồng video");
    } else {
        streamImg.src = streamUrl;
        streamImg.style.display = 'block';
        txtStatus.style.display = 'none';
        btnStream.innerText = "DỪNG STREAM";
        btnStream.style.background = "#dc2626";
        isStreaming = true;
        updateLog("Đang kết nối Stream...");
    }
}

async function capturePhotoInline(idLabel = "Manual") {
    const captureUrl = `${baseHost}/capture?_cb=${Date.now()}`;
    updateLog("Đang chụp ảnh...");
    try {
        const response = await fetch(captureUrl);
        if (!response.ok) throw new Error("Lỗi capture");
        const blob = await response.blob();
        const imgUrl = URL.createObjectURL(blob);
        addHistoryEntry(idLabel, imgUrl);
        updateLog(`Đã chụp ảnh: ${idLabel}`);
    } catch (error) {
        updateLog("Lỗi chụp ảnh: " + error.message, true);
    }
}

function addHistoryEntry(id, imgUrl = null) {
    const emptyState = historyList.querySelector('.empty-state');
    if (emptyState) emptyState.remove();
    const entry = document.createElement('div');
    entry.className = 'history-item';
    const photoHtml = imgUrl ? `<div class="history-photo"><img src="${imgUrl}" onclick="window.open('${imgUrl}')"></div>` : '';
    entry.innerHTML = `
        <div class="history-info">
            <span class="id-badge" style="background:var(--success); color:white; padding:2px 6px; border-radius:4px; font-weight:bold;">ID: ${id}</span>
            <span style="font-size:0.9rem; margin-left:5px;">vào khu vực</span>
            <span style="display:block; font-size:0.75rem; color:#94a3b8; margin-top:5px;">${getCurrentTime()}</span>
        </div>
        ${photoHtml}
    `;
    historyList.prepend(entry);
}

async function sendCommand(variable, value) {
    const url = `${baseHost}/control?var=${variable}&val=${value}`;
    updateLog(`Gửi lệnh: ${variable}...`);
    try {
        const response = await fetch(url);
        if (response.ok) updateLog(`Thành công: ${variable.toUpperCase()}`);
        else throw new Error("Server error");
    } catch (error) {
        updateLog(`Lỗi: Không kết nối được tới ESP32`, true);
    }
}

async function checkConnection() {
    try {
        const response = await fetch(`${baseHost}/status`, { signal: AbortSignal.timeout(2000) });
        if (response.ok) {
            connectionBadge.innerText = "Trực tuyến";
            connectionBadge.style.background = "#dcfce7";
            connectionBadge.style.color = "#16a34a";
        }
    } catch (e) {
        connectionBadge.innerText = "Ngoại tuyến";
        connectionBadge.style.background = "#fee2e2";
        connectionBadge.style.color = "#dc2626";
    }
}

// --- 3. EVENT LISTENERS ---
btnStream.addEventListener('click', toggleStream);
document.getElementById('btn-capture').addEventListener('click', () => capturePhotoInline("Manual"));
document.getElementById('btn-detect').addEventListener('click', () => sendCommand('face_detect', 1));
document.getElementById('btn-enroll').addEventListener('click', () => sendCommand('face_enroll', 1));
document.getElementById('btn-recognize').addEventListener('click', async () => {
    await sendCommand('face_recognize', 1);
    updateLog("Chế độ nhận diện đang bật...");
    setTimeout(() => { capturePhotoInline("Face ID"); }, 2000);
});
document.getElementById('clear-history').addEventListener('click', () => {
    historyList.innerHTML = '<div class="empty-state">Chưa có dữ liệu ra vào</div>';
});

// Hỗ trợ Enter để đăng nhập
document.getElementById('password-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleLogin();
});