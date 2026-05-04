// --- 1. CONFIGURATION (REPLACE THESE) ---
const myToken = "8629265769:AAEOEzwVNJfj_aZMxOHntSvb7f4oD-5zJ64"; 
const myGroup = "-1003721521415"; 

// Replace these names with your actual registered student list
const masterList = [
  "Abebe Balcha", 
  "Sara Mohammed", 
  "Dawit Tekle", 
  "Marta Haji"
]; 

let currentSession = null;
let attendance = JSON.parse(localStorage.getItem("attendance")) || [];
let isClassOpen = false; // Controls if students can join

// --- 2. TELEGRAM CONNECTIVITY ---
async function notifyTelegram(message) {
  const url = `https://api.telegram.org/bot${myToken}/sendMessage?chat_id=${myGroup}&text=${encodeURIComponent(message)}&parse_mode=Markdown`;
  try { 
    await fetch(url); 
  } catch (e) { 
    console.error("Telegram Error:", e); 
  }
}

// --- 3. TEACHER CONTROLS ---
function toggleClass() {
  isClassOpen = !isClassOpen;
  const statusTab = document.getElementById("classStatus");
  const btn = document.getElementById("toggleBtn");

  if (isClassOpen) {
    statusTab.innerText = "Class is LIVE 🟢";
    btn.innerText = "End Session & Lock";
    btn.style.backgroundColor = "#ff4d4d";
    notifyTelegram("🚀 *Attendance Session Started!*");
  } else {
    statusTab.innerText = "Class is CLOSED 🔴";
    btn.innerText = "Start New Session";
    btn.style.backgroundColor = "#4CAF50";
    
    // THE BACKUP FEATURE:
    const backupData = JSON.stringify(attendance);
    notifyTelegram("🏁 *Class Closed.* \n\n📦 *DATABASE BACKUP:* \n`" + backupData + "`");
    
    // Automatically show the missing report for today
    showMissingStudents();
  }
}
  function givePermission() {
  const nameInput = prompt("Enter the student's FULL name for Permission:");
  const reason = prompt("Enter the reason (e.g., Sick, Power Outage, Work):");

  // Check if name is valid and in your master list
  if (nameInput && masterList.includes(nameInput)) {
    const now = new Date();
    const excusedEntry = {
      name: nameInput,
      date: now.toLocaleDateString(),
      join: "EXCUSED",
      leave: "EXCUSED",
      status: `Permission: ${reason}`,
      joinRaw: now // needed to prevent errors in other functions
    };

    attendance.push(excusedEntry);
    saveData();
    renderTable(); // This refreshes the table on your screen
    
    if (typeof notifyTelegram === "function") {
      notifyTelegram(`🟡 *PERMISSION:* ${nameInput} (${reason})`);
    }
    
    alert(`${nameInput} has been marked as Excused.`);
  } else {
    alert("Error: That name is not in your Master List. Check the spelling!");
  }
}
// 2. THE MISSING PERSONS FUNCTION
function showMissingStudents() {
  // Get names of everyone currently in the attendance table
  const namesPresent = attendance.map(entry => entry.name);

  // Compare Master List against those who are present
  const missing = masterList.filter(name => !namesPresent.includes(name));

  const reportDiv = document.getElementById("missingReportSection");
  
  if (missing.length === 0) {
    reportDiv.innerHTML = "<h4 style='color:green;'>🎉 Excellent! Everyone is accounted for.</h4>";
  } else {
    let listHTML = `<h4 style="color:red;">Missing Students (${missing.length}):</h4><ul>`;
    missing.forEach(name => {
      listHTML += `<li style="color:red; font-weight:bold;">${name}</li>`;
    });
    listHTML += "</ul>";
    
    reportDiv.innerHTML = listHTML;
    
    if (typeof notifyTelegram === "function") {
      notifyTelegram("⚠️ *The following students are absent:* \n" + missing.join("\n"));
    }
  }
}
// --- 4. JOIN & LEAVE LOGIC ---
function joinClass() {
  if (!isClassOpen) return alert("Class is closed! You cannot join now.");

  const nameInput = document.getElementById("name").value.trim();
  if (!nameInput) return alert("Enter your name");

  // Only allow names on your official registration list
  if (!masterList.includes(nameInput)) {
    return alert("Name not found in Master List. Please check spelling.");
  }

  const alreadyActive = attendance.find(entry => entry.name === nameInput && !entry.leave);
  if (alreadyActive) return alert("You are already signed in.");

  const now = new Date();
  currentSession = {
    name: nameInput,
    date: now.toLocaleDateString(), // Tracks day for your 3x week schedule
    join: now.toLocaleTimeString(),
    joinRaw: now
  };

  attendance.push(currentSession);
  notifyTelegram(`✅ *${nameInput}* has joined.`);
  
  saveData();
  renderTable();
}
function clearData() {
  if (confirm("⚠️ This will delete ALL attendance records for today. Are you sure?")) {
    // 1. Wipe the browser storage
    localStorage.removeItem("attendance");
    
    // 2. Empty the local variable
    attendance = [];
    
    // 3. Reset the current active session
    currentSession = null;
    
    // 4. Update the screen immediately
    renderTable(); 
    
    // 5. Clear the Missing Report if it's visible
    const reportDiv = document.getElementById("missingReportSection");
    if (reportDiv) reportDiv.innerHTML = "";
    
    alert("Records cleared successfully.");
  }
}
function leaveClass() {
  if (!currentSession) return alert("You must join first!");

  const now = new Date();
  const durationSec = Math.floor((now - currentSession.joinRaw) / 1000);

  currentSession.leave = now.toLocaleTimeString();
  currentSession.duration = `${Math.floor(durationSec / 60)} min ${durationSec % 60} sec`;
  currentSession.status = durationSec >= 600 ? "Present ✅" : "Absent ❌"; // 10-minute rule

  notifyTelegram(`❌ *${currentSession.name}* left. Duration: ${currentSession.duration}`);

  currentSession = null;
  saveData();
  renderTable();
}

// --- 5. THE MISSING PERSONS ENGINE ---
function showMissingStudents() {
  const presentNames = attendance.map(entry => entry.name);
  const missing = masterList.filter(name => !presentNames.includes(name)); // Finds the skipped names

  const reportDiv = document.getElementById("missingReportSection");
  if (missing.length === 0) {
    reportDiv.innerHTML = "<p style='color:green;'>🎉 Everyone is present!</p>";
  } else {
    reportDiv.innerHTML = `<h4>Missing (${missing.length}):</h4><ul style='color:red;'>` + 
                          missing.map(name => `<li>${name}</li>`).join('') + "</ul>";
    notifyTelegram("⚠️ Missing today: " + missing.join(", "));
  }
}

// --- 6. UTILITIES ---
function saveData() {
  localStorage.setItem("attendance", JSON.stringify(attendance));
}

function renderTable() {
  const table = document.getElementById("attendanceTable");
  if (!table) return;
  table.innerHTML = "";

  attendance.forEach(entry => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${entry.name}</td>
      <td>${entry.date}</td>
      <td>${entry.join}</td>
      <td>${entry.leave || "-"}</td>
      <td>${entry.status || "-"}</td>
    `;
    table.appendChild(row);
  });
  renderActiveStudents();
}
function generateMonthlySummary() {
  const summary = {};

  // Initialize every student from your Master List with 0 counts
  masterList.forEach(name => {
    summary[name] = { present: 0, absent: 0, excused: 0 };
  });

  // Calculate based on the stored history
  attendance.forEach(entry => {
    if (summary[entry.name]) {
      if (entry.status && entry.status.includes("Present")) {
        summary[entry.name].present++;
      } else if (entry.status && entry.status.includes("Permission")) {
        summary[entry.name].excused++;
      } else if (entry.status && entry.status.includes("Absent")) {
        summary[entry.name].absent++;
      }
    }
  });
function restoreBackup() {
  const backupText = prompt("📋 Paste the Database Backup text from Telegram here:");
  
  if (backupText) {
    try {
      // 1. Validate: Make sure it's actually a list of student data
      const parsedData = JSON.parse(backupText);
      
      if (Array.isArray(parsedData)) {
        // 2. Save it to the browser's memory
        localStorage.setItem("attendance", backupText);
        
        // 3. Update the local variable and refresh
        attendance = parsedData;
        renderTable(); 
        
        alert("✅ Data Restored successfully! Your history is back.");
        location.reload(); // Hard refresh to update all metrics
      } else {
        throw new Error("Invalid format");
      }
    } catch (e) {
      alert("❌ Error: That text is not a valid backup. Please copy the entire message from Telegram.");
      console.error("Restore Error:", e);
    }
  }
}
  // Create the CSV for the Summary
  let csv = "Name,Total Classes,Present,Absent,Excused,Attendance Rate%\n";
  
  for (const name in summary) {
    const s = summary[name];
    const total = s.present + s.absent + s.excused;
    const rate = total > 0 ? ((s.present / total) * 100).toFixed(1) : 0;
    
    csv += `${name},${total},${s.present},${s.absent},${s.excused},${rate}%\n`;
  }

  // Download the Summary File
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `Monthly_Attendance_Summary.csv`;
  a.click();
}

function renderActiveStudents() {
  const activeDiv = document.getElementById("activeList");
  if (!activeDiv) return;
  activeDiv.innerHTML = "";
  attendance.filter(entry => !entry.leave).forEach(student => {
    const badge = document.createElement("span");
    badge.className = "active-badge";
    badge.innerText = `👤 ${student.name}`;
    activeDiv.appendChild(badge);
  });
}
function sendMonthlySummaryToTelegram() {
  const summary = {};
  masterList.forEach(name => {
    summary[name] = { present: 0, absent: 0, excused: 0 };
  });

  // Calculate totals from history
  attendance.forEach(entry => {
    if (summary[entry.name]) {
      if (entry.status?.includes("Present")) summary[entry.name].present++;
      else if (entry.status?.includes("Permission")) summary[entry.name].excused++;
      else if (entry.status?.includes("Absent")) summary[entry.name].absent++;
    }
  });

  // Format the Telegram Message
  let message = "📊 *Monthly Attendance Summary*\n";
  message += "----------------------------\n";
  
  for (const name in summary) {
    const s = summary[name];
    const total = s.present + s.absent + s.excused;
    const rate = total > 0 ? ((s.present / total) * 100).toFixed(0) : 0;
    
    message += `👤 *${name}*\n`;
    message += `✅ ${s.present} | ❌ ${s.absent} | 🟡 ${s.excused} | *Score: ${rate}%*\n\n`;
  }

  notifyTelegram(message);
  alert("Summary sent to Telegram Group!");
}
function showMissingStudents() {
  const namesPresent = attendance.map(entry => entry.name);
  const missing = masterList.filter(name => !namesPresent.includes(name));
  const reportDiv = document.getElementById("missingReportSection");
  
  if (missing.length === 0) {
    reportDiv.innerHTML = "<h4 style='color:green;'>🎉 Everyone is present!</h4>";
    notifyTelegram("✅ *Daily Report:* Everyone attended class today!");
  } else {
    // Show on website
    reportDiv.innerHTML = `<h4 style="color:red;">Missing Today (${missing.length}):</h4><ul>` + 
                          missing.map(name => `<li>${name}</li>`).join('') + "</ul>";
    
    // Send to Telegram
    const telegramMsg = "⚠️ *Daily Absent Report*\n" + 
                        "-------------------\n" + 
                        missing.map(name => `❌ ${name}`).join("\n");
    notifyTelegram(telegramMsg);
  }
}
function exportData() {
  // 1. Start the CSV with headers
  let csv = "Name,Date,Join,Leave,Status\n";
  const todayDate = new Date().toLocaleDateString();

  // 2. Add everyone who is already in the attendance list (Present/Excused)
  attendance.forEach(e => {
    csv += `${e.name},${e.date},${e.join},${e.leave || "-"},${e.status || "-"}\n`;
  });

  // 3. Find who is NOT in the attendance list and add them as "Absent"
  const namesPresent = attendance.map(entry => entry.name);
  const missing = masterList.filter(name => !namesPresent.includes(name));

  missing.forEach(name => {
    // This adds a row for every student who didn't show up
    csv += `${name},${todayDate},ABSENT,ABSENT,Absent ❌\n`;
  });

  // 4. Download the file
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `Attendance_Report_${todayDate}.csv`;
  a.click();
}
window.onload = renderTable;