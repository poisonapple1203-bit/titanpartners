const firebaseConfig = {
    apiKey: "AIzaSyCW7OwDJn4vM0tPObuxXzh9Z9vSpVLB6QY",
    authDomain: "titan-partners.firebaseapp.com",
    databaseURL: "https://titan-partners-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "titan-partners",
    storageBucket: "titan-partners.firebasestorage.app",
    messagingSenderId: "368375523942",
    appId: "1:368375523942:web:8cef7696d20e21684b1ba7",
    measurementId: "G-5FWM4L1E8C"
};

const TELEGRAM_TOKEN = "8676707157:AAEiMmp4pk7_9__jfe4peMrw-Ly91M1M4qY";
const CHAT_IDS = { A: "5860122423", B: "8626776238" };

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let records = [];
let nicknames = { A: "조핏", B: "봉핏" };
let currentUser = 'A';
let selectedKey = null;

const init = () => {
    const now = new Date();
    document.getElementById('inDate').value = now.toISOString().substring(0, 10);
    document.getElementById('inTime').value = now.toTimeString().substring(0, 5);
    
    db.ref('nicknames').on('value', (s) => { 
        if(s.val()){ 
            nicknames = s.val(); 
            updateNicknameUI(); 
            render(); 
        } 
    });
    
    db.ref('records').on('value', (s) => { 
        records = s.val() ? Object.values(s.val()) : []; 
        render(); 
    });
};

async function sendTelegramPush(sender, rate, date, time, isEdit = false) {
    const receiverId = CHAT_IDS[sender === 'A' ? 'B' : 'A'];
    const title = isEdit ? "수익률 수정 알림" : "수익률 입력 알림";
    const message = `🔔 [${title}]\n\n${nicknames[sender]}님이 ${isEdit ? '수정' : '입력'}했습니다!\n📈 수익률: ${rate.toFixed(2)}%\n⏰ 시점: ${date} ${time}\n\n👉 <a href="https://titanpartners.poisonapple1203.workers.dev/">확인하러가기</a>`;
    try { 
        await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: receiverId, text: message, parse_mode: 'HTML' })
        }); 
    } catch (e) { 
        console.error(e); 
    }
}

function render() {
    const tbody = document.querySelector("#recordTable tbody");
    tbody.innerHTML = "";
    
    // 시간순 정렬
    records.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    
    const groups = {};
    records.forEach(r => { 
        const k = `${r.date} ${r.time}`; 
        if(!groups[k]) groups[k] = { A: null, B: null }; 
        groups[k][r.user] = r; 
    });
    
    const sortedKeys = Object.keys(groups).sort((a, b) => a.localeCompare(b));
    
    [...sortedKeys].reverse().forEach(key => {
        const [d, t] = key.split(' ');
        const rA = groups[key].A, rB = groups[key].B;
        const row = document.createElement('tr');
        if (selectedKey === key) row.classList.add('selected');
        
        row.onclick = () => selectSnapshot(rA, rB, key);
        
        row.innerHTML = `
            <td data-label="날짜">${d}</td>
            <td data-label="시간">${t}</td>
            <td data-label="${nicknames.A}" class="val-a">${renderUserCell(rA, 'A', d, t)}</td>
            <td data-label="${nicknames.B}" class="val-b">${renderUserCell(rB, 'B', d, t)}</td>
            <td data-label="배율">${(rA && rB && rB.rate !== 0) ? (rA.rate / rB.rate).toFixed(2)+'배' : '-'}</td>`;
        tbody.appendChild(row);
    });
}

function renderUserCell(record, userType, date, time) {
    if (!record) {
        return `<button class="btn-fill" onclick="event.stopPropagation(); prepareFill('${date}','${time}','${userType}')">미입력</button>`;
    }
    return `
        <div class="cell-content">
            <span class="rate-text">${record.rate.toFixed(2)}%</span>
            <div class="action-group">
                <button class="btn-mini-edit" onclick="event.stopPropagation(); editOne('${record.id}', ${record.rate}, '${record.user}', '${record.date}', '${record.time}')">수정</button>
                <button class="btn-mini-del" onclick="event.stopPropagation(); deleteOne('${record.id}')">삭제</button>
            </div>
        </div>`;
}

function editOne(id, currentRate, user, date, time) {
    const newRate = prompt(`${nicknames[user]}님의 새로운 수익률을 입력하세요 (%):`, currentRate);
    if (newRate !== null && !isNaN(parseFloat(newRate))) {
        const rateVal = parseFloat(newRate);
        db.ref('records/' + id).update({ rate: rateVal }).then(() => {
            sendTelegramPush(user, rateVal, date, time, true);
            alert("수정되었습니다.");
        });
    }
}

function deleteOne(id) { 
    if (id && confirm("해당 수익률 기록을 삭제하시겠습니까?\n(두 사용자 기록이 모두 삭제되면 행이 사라집니다.)")) {
        db.ref('records/' + id).remove().then(() => {
            alert("삭제되었습니다.");
        }); 
    }
}

function addData() {
    const date = document.getElementById('inDate').value;
    const time = document.getElementById('inTime').value;
    const rate = parseFloat(document.getElementById('inRate').value);
    
    if (isNaN(rate)) return alert("수익률을 입력하세요.");
    
    const newId = Date.now().toString();
    db.ref('records/' + newId).set({ 
        id: newId, 
        user: currentUser, 
        date, 
        time, 
        rate 
    }).then(() => {
        sendTelegramPush(currentUser, rate, date, time);
        alert("기록되었습니다.");
    });
    
    document.getElementById('inRate').value = '';
}

function selectSnapshot(a, b, key) {
    selectedKey = key;
    document.getElementById('snapA').innerText = a ? a.rate.toFixed(2) + "%" : "-";
    document.getElementById('snapB').innerText = b ? b.rate.toFixed(2) + "%" : "-";
    const sr = document.getElementById('snapRatio');
    sr.innerText = (a && b && b.rate !== 0) ? (a.rate / b.rate).toFixed(2) + "배" : "-";
    render();
}

function changeNickname(u) { 
    const n = prompt("새 닉네임을 입력하세요:", nicknames[u]); 
    if(n) db.ref('nicknames').update({ [u]: n }); 
}

function updateNicknameUI() {
    document.getElementById('nameA').innerText = nicknames.A;
    document.getElementById('nameB').innerText = nicknames.B;
    document.querySelectorAll('.lbl-name-a').forEach(e => e.innerText = nicknames.A);
    document.querySelectorAll('.lbl-name-b').forEach(e => e.innerText = nicknames.B);
}

function setUser(u) { 
    currentUser = u; 
    document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active')); 
    document.getElementById('btnSet'+u).classList.add('active'); 
}

function prepareFill(d, t, u) { 
    document.getElementById('inDate').value = d; 
    document.getElementById('inTime').value = t; 
    setUser(u); 
    document.getElementById('inRate').focus(); 
}

init();