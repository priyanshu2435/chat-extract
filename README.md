# WhatsApp Group Member Message Extractor & Analytics

A 100% private, offline, and ban-risk-free web tool to extract, analyze, search, and export all messages sent by any specific person in a WhatsApp group.

---

## 🚀 Key Features

1. **Automatic Member Detection**:
   - Parses the group `.txt` chat export and instantly lists all group participants with their total message counts and participation percentage.
2. **Individual Person Filter**:
   - Click on any member to filter and isolate only the messages sent by that specific person.
3. **Interactive WhatsApp-style Chat Viewer**:
   - Clean message feed with timestamps, sender tags, and multi-line support.
4. **Real-time Keyword & Media Search**:
   - Search by words/phrases with live text highlighting.
   - Filter by media attachments (`<Media omitted>`).
   - Filter by start date.
5. **Member Insights & Charts**:
   - **Active Hours of Day**: Interactive bar chart showing peak texting hours (00:00 to 23:00).
   - **Weekly Distribution**: Bar chart showing activity by days of the week (Mon–Sun).
   - **Top Words Cloud**: Frequently used words (excluding common stop words).
   - Key stats: Total messages, group share %, word count, media sent.
6. **Multi-Format Export**:
   - **CSV (Excel ready)** with proper UTF-8 BOM encoding.
   - **JSON** for developer workflows.
   - **Clean Text (.txt)** formatted without other members' messages.
7. **Cross-Platform Format Support**:
   - Supports both Android (`DD/MM/YYYY, HH:MM - Sender: Message`) and iOS (`[DD/MM/YYYY, HH:MM:SS] Sender: Message`), 12-hour AM/PM and 24-hour clocks, and strips invisible Unicode directional markers (`\u200e`, `\u202f`).
8. **100% Ban-Free & Private**:
   - Runs purely in your local web browser. No data is sent over the internet or to any third-party servers.

---

## 🏃 Quick Start

### Method 1: Double click
Simply double-click `start.bat` or open `index.html` directly in your web browser (Chrome, Edge, Firefox, Brave, Safari).

### Method 2: Python Local Server
Run in PowerShell / Terminal:
```bash
python -m http.server 8080
```
Then visit: `http://localhost:8080`

---

## 📱 How to Export Chat from WhatsApp
1. Open the WhatsApp group on your phone.
2. Tap the **Group Name** or the **Three Dots (⋮)** at the top right.
3. Select **More** → **Export chat**.
4. Choose **Without Media** (for quick and lightweight file transfer).
5. Drag and drop the `.txt` file onto the web app!
