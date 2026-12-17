/**
 * WhatsApp Group Extractor & Analytics App
 */

// Application State
const state = {
  rawChat: null,
  parsedData: null,
  selectedMember: null, // null means "All Users"
  searchQuery: '',
  mediaOnlyFilter: false,
  startDateFilter: '',
  hourlyChart: null,
  weeklyChart: null
};

// Common Stop words to exclude from top words cloud
const STOP_WORDS = new Set([
  'the', 'and', 'to', 'a', 'of', 'in', 'i', 'is', 'that', 'it', 'on', 'you',
  'this', 'for', 'with', 'was', 'as', 'at', 'be', 'are', 'not', 'have', 'from',
  'or', 'by', 'an', 'my', 'all', 'we', 'they', 'so', 'me', 'what', 'can', 'if',
  'but', 'will', 'your', 'no', 'do', 'there', 'just', 'like', 'omitted', 'media',
  'ok', 'yes', 'no', 'okay', 'hey', 'hi', 'hello', 'image', 'video', 'message'
]);

// Colors for sender avatars
const AVATAR_COLORS = [
  'bg-emerald-600', 'bg-blue-600', 'bg-purple-600', 'bg-pink-600',
  'bg-amber-600', 'bg-indigo-600', 'bg-cyan-600', 'bg-rose-600'
];

function getAvatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const uploadSection = document.getElementById('upload-section');
const dashboardSection = document.getElementById('dashboard-section');
const resetBtn = document.getElementById('reset-btn');
const loadSampleBtn = document.getElementById('load-sample-btn');

const membersListEl = document.getElementById('members-list');
const membersCountEl = document.getElementById('members-count');
const memberSearchInput = document.getElementById('member-search-input');
const selectAllUsersBtn = document.getElementById('select-all-users-btn');
const allMsgsCountEl = document.getElementById('all-msgs-count');
const totalMessagesBadge = document.getElementById('total-messages-badge');
const groupDateRangeEl = document.getElementById('group-date-range');

const messagesContainer = document.getElementById('messages-container');
const selectedUserAvatar = document.getElementById('selected-user-avatar');
const selectedUserTitle = document.getElementById('selected-user-title');
const selectedUserStats = document.getElementById('selected-user-stats');

const messageSearchInput = document.getElementById('message-search-input');
const filterMediaBtn = document.getElementById('filter-media-btn');
const filterStartDate = document.getElementById('filter-start-date');

const exportBtn = document.getElementById('export-btn');
const exportMenu = document.getElementById('export-menu');
const exportCsvBtn = document.getElementById('export-csv-btn');
const exportJsonBtn = document.getElementById('export-json-btn');
const exportTxtBtn = document.getElementById('export-txt-btn');

// Stats Elements
const statTotalMessages = document.getElementById('stat-total-messages');
const statSharePercent = document.getElementById('stat-share-percent');
const statWordsCount = document.getElementById('stat-words-count');
const statMediaCount = document.getElementById('stat-media-count');
const topWordsCloud = document.getElementById('top-words-cloud');

// Initialize Lucide Icons
function refreshIcons() {
  if (window.lucide) {
    lucide.createIcons();
  }
}

// Event Listeners for Upload
dropZone.addEventListener('click', () => fileInput.click());

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-active');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-active');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-active');
  const files = e.dataTransfer.files;
  if (files.length > 0) processFile(files[0]);
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) processFile(e.target.files[0]);
});

function processFile(file) {
  if (!file.name.endsWith('.txt')) {
    alert('Please upload a valid WhatsApp .txt export file.');
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    loadChatContent(e.target.result);
  };
  reader.readAsText(file, 'utf-8');
}

// Load and Parse Chat
function loadChatContent(text) {
  const parser = new WhatsAppParser();
  const parsed = parser.parse(text);

  if (parsed.messages.length === 0) {
    alert('Could not find recognizable WhatsApp messages in this file. Please make sure it is an exported WhatsApp chat file.');
    return;
  }

  state.parsedData = parsed;
  state.selectedMember = null;
  state.searchQuery = '';
  state.mediaOnlyFilter = false;
  state.startDateFilter = '';

  // Toggle UI visibility
  uploadSection.classList.add('hidden');
  dashboardSection.classList.remove('hidden');
  resetBtn.classList.remove('hidden');

  // Populate UI
  totalMessagesBadge.textContent = `${parsed.totalCount.toLocaleString()} msgs`;
  allMsgsCountEl.textContent = parsed.totalCount.toLocaleString();
  membersCountEl.textContent = parsed.members.length;
  groupDateRangeEl.textContent = `${parsed.dateRange.start} → ${parsed.dateRange.end}`;

  renderMemberList();
  updateView();
  refreshIcons();
}

// Render Members List
function renderMemberList(filterQuery = '') {
  membersListEl.innerHTML = '';
  const query = filterQuery.toLowerCase();
  const filtered = state.parsedData.members.filter(m => 
    m.name.toLowerCase().includes(query)
  );

  filtered.forEach(member => {
    const isSelected = state.selectedMember === member.name;
    const btn = document.createElement('button');
    btn.className = `w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition group border ${
      isSelected 
        ? 'bg-emerald-500/20 border-emerald-500/60 text-white shadow-md' 
        : 'bg-slate-900/60 border-slate-800/80 hover:bg-slate-800/80 text-slate-300 hover:text-white'
    }`;

    const percent = ((member.totalMessages / state.parsedData.totalCount) * 100).toFixed(1);
    const avatarColor = getAvatarColor(member.name);
    const initials = getInitials(member.name);

    btn.innerHTML = `
      <div class="flex items-center gap-2.5 truncate">
        <div class="w-7 h-7 rounded-lg ${avatarColor} text-white flex items-center justify-center font-bold text-[10px] flex-shrink-0">
          ${initials}
        </div>
        <div class="truncate">
          <div class="font-semibold truncate">${escapeHtml(member.name)}</div>
          <div class="text-[10px] text-slate-400">${percent}% of group</div>
        </div>
      </div>
      <div class="text-right flex-shrink-0 ml-2">
        <span class="text-[11px] font-bold ${isSelected ? 'text-emerald-400' : 'text-slate-300'}">
          ${member.totalMessages.toLocaleString()}
        </span>
      </div>
    `;

    btn.addEventListener('click', () => {
      selectMember(member.name);
    });

    membersListEl.appendChild(btn);
  });
}

function selectMember(name) {
  state.selectedMember = name;

  // Update styles of buttons
  if (name === null) {
    selectAllUsersBtn.className = 'w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition bg-emerald-500/10 border border-emerald-500/40 text-emerald-300';
  } else {
    selectAllUsersBtn.className = 'w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition bg-slate-900/50 border border-slate-800 text-slate-400 hover:text-white';
  }

  renderMemberList(memberSearchInput.value);
  updateView();
}

selectAllUsersBtn.addEventListener('click', () => {
  selectMember(null);
});

memberSearchInput.addEventListener('input', (e) => {
  renderMemberList(e.target.value);
});

// Update View (Messages Feed, Header, Stats, Charts)
function updateView() {
  const allMsgs = state.parsedData.messages;
  
  // Filter messages
  let filtered = allMsgs.filter(m => {
    // Member filter
    if (state.selectedMember !== null) {
      if (m.sender !== state.selectedMember) return false;
    } else {
      // Don't show system messages in member-only views unless 'All' is selected
    }

    // Media filter
    if (state.mediaOnlyFilter && !m.isMedia) return false;

    // Search query
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      if (!m.message.toLowerCase().includes(q)) return false;
    }

    // Date filter
    if (state.startDateFilter && m.isoDate) {
      if (m.isoDate < state.startDateFilter) return false;
    }

    return true;
  });

  // Update Center Header
  if (state.selectedMember) {
    selectedUserTitle.textContent = state.selectedMember;
    selectedUserAvatar.textContent = getInitials(state.selectedMember);
    selectedUserAvatar.className = `w-9 h-9 rounded-full ${getAvatarColor(state.selectedMember)} text-white flex items-center justify-center font-bold text-xs`;
    selectedUserStats.textContent = `Showing ${filtered.length.toLocaleString()} of ${getMemberTotal(state.selectedMember).toLocaleString()} messages`;
  } else {
    selectedUserTitle.textContent = 'Entire Group (All Users)';
    selectedUserAvatar.textContent = 'ALL';
    selectedUserAvatar.className = 'w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center font-bold text-xs text-emerald-400';
    selectedUserStats.textContent = `Showing ${filtered.length.toLocaleString()} messages across all members`;
  }

  // Render Messages
  renderMessages(filtered);

  // Update Insights & Analytics
  updateAnalytics(filtered);

  refreshIcons();
}

function getMemberTotal(name) {
  const found = state.parsedData.members.find(m => m.name === name);
  return found ? found.totalMessages : 0;
}

// Render Messages to Feed
function renderMessages(messages) {
  messagesContainer.innerHTML = '';

  if (messages.length === 0) {
    messagesContainer.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
        <i data-lucide="inbox" class="w-12 h-12 stroke-1 mb-2"></i>
        <p class="text-sm font-semibold text-slate-400">No messages found matching criteria.</p>
        <p class="text-xs text-slate-500 mt-1">Try clearing search filters or selecting another member.</p>
      </div>
    `;
    refreshIcons();
    return;
  }

  const query = state.searchQuery.trim();
  const fragment = document.createDocumentFragment();

  messages.forEach(msg => {
    if (msg.isSystem) {
      const sysDiv = document.createElement('div');
      sysDiv.className = 'text-center my-2';
      sysDiv.innerHTML = `<span class="system-msg text-[10px] px-3 py-1 rounded-full">${escapeHtml(msg.message)}</span>`;
      fragment.appendChild(sysDiv);
      return;
    }

    const bubble = document.createElement('div');
    const isTarget = state.selectedMember && msg.sender === state.selectedMember;
    bubble.className = `chat-bubble p-3 rounded-2xl max-w-[85%] text-xs shadow-md border ${
      isTarget 
        ? 'ml-auto bg-emerald-950/40 border-emerald-500/30 text-emerald-50 rounded-br-none' 
        : 'mr-auto bg-slate-900 border-slate-800 text-slate-200 rounded-bl-none'
    }`;

    // Sender header
    let headerHtml = '';
    if (!state.selectedMember) {
      headerHtml = `
        <div class="flex items-center justify-between mb-1 gap-2">
          <span class="font-bold text-[11px] text-emerald-400">${escapeHtml(msg.sender)}</span>
          <span class="text-[10px] text-slate-500">${escapeHtml(msg.date)} ${escapeHtml(msg.time)}</span>
        </div>
      `;
    } else {
      headerHtml = `
        <div class="flex items-center justify-end mb-1 text-[10px] text-slate-500">
          <span>${escapeHtml(msg.date)} ${escapeHtml(msg.time)}</span>
        </div>
      `;
    }

    // Message body
    let bodyHtml = '';
    if (msg.isMedia) {
      bodyHtml = `
        <div class="media-tag px-2.5 py-1.5 rounded-lg flex items-center gap-2 font-medium">
          <i data-lucide="paperclip" class="w-3.5 h-3.5"></i>
          <span>${escapeHtml(msg.message)}</span>
        </div>
      `;
    } else {
      let text = escapeHtml(msg.message);
      if (query) {
        const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
        text = text.replace(regex, '<mark class="search-highlight">$1</mark>');
      }
      bodyHtml = `<div class="whitespace-pre-wrap leading-relaxed select-text">${text}</div>`;
    }

    bubble.innerHTML = headerHtml + bodyHtml;
    fragment.appendChild(bubble);
  });

  messagesContainer.appendChild(fragment);
  // Scroll to bottom
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Update Insights & Analytics
function updateAnalytics(messages) {
  const nonSystem = messages.filter(m => !m.isSystem);
  const total = nonSystem.length;

  statTotalMessages.textContent = total.toLocaleString();

  // Share %
  const groupTotal = state.parsedData.totalCount;
  const share = groupTotal > 0 ? ((total / groupTotal) * 100).toFixed(1) : 0;
  statSharePercent.textContent = `${share}%`;

  // Words count
  let totalWords = 0;
  let mediaCount = 0;
  const wordFreq = {};
  const hourCounts = new Array(24).fill(0);
  const dayCounts = [0, 0, 0, 0, 0, 0, 0]; // Sun to Sat

  nonSystem.forEach(m => {
    if (m.isMedia) {
      mediaCount++;
    } else {
      const words = m.message.toLowerCase().match(/\b[a-zA-Z0-9_\u00C0-\u017F]{3,}\b/g) || [];
      totalWords += words.length;
      words.forEach(w => {
        if (!STOP_WORDS.has(w)) {
          wordFreq[w] = (wordFreq[w] || 0) + 1;
        }
      });
    }

    // Hour distribution
    if (typeof m.hour === 'number' && m.hour >= 0 && m.hour <= 23) {
      hourCounts[m.hour]++;
    }

    // Day of week
    if (m.isoDate) {
      const d = new Date(m.isoDate);
      if (!isNaN(d.getTime())) {
        dayCounts[d.getDay()]++;
      }
    }
  });

  statWordsCount.textContent = totalWords.toLocaleString();
  statMediaCount.textContent = mediaCount.toLocaleString();

  // Top Words Cloud
  renderTopWords(wordFreq);

  // Render Charts
  renderHourlyChart(hourCounts);
  renderWeeklyChart(dayCounts);
}

function renderTopWords(wordFreq) {
  topWordsCloud.innerHTML = '';
  const sortedWords = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18);

  if (sortedWords.length === 0) {
    topWordsCloud.innerHTML = '<span class="text-xs text-slate-500 italic">No significant words found</span>';
    return;
  }

  sortedWords.forEach(([word, count]) => {
    const pill = document.createElement('span');
    pill.className = 'text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 px-2 py-0.5 rounded-md cursor-pointer transition';
    pill.title = `${count} occurrences`;
    pill.textContent = `${word} (${count})`;
    pill.addEventListener('click', () => {
      messageSearchInput.value = word;
      state.searchQuery = word;
      updateView();
    });
    topWordsCloud.appendChild(pill);
  });
}

// Chart.js: Hourly distribution
function renderHourlyChart(hourCounts) {
  const ctx = document.getElementById('hourly-chart').getContext('2d');
  const labels = Array.from({ length: 24 }, (_, i) => `${i}:00`);

  if (state.hourlyChart) {
    state.hourlyChart.destroy();
  }

  state.hourlyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{
        label: 'Messages',
        data: hourCounts,
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        hoverBackgroundColor: 'rgba(52, 211, 153, 0.9)',
        borderRadius: 3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0f172a',
          titleColor: '#e2e8f0',
          bodyColor: '#34d399',
          borderColor: '#334155',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 8 },
          grid: { display: false }
        },
        y: {
          ticks: { color: '#64748b', font: { size: 9 } },
          grid: { color: 'rgba(51, 65, 85, 0.3)' }
        }
      }
    }
  });
}

// Chart.js: Weekly distribution
function renderWeeklyChart(dayCounts) {
  const ctx = document.getElementById('weekly-chart').getContext('2d');
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (state.weeklyChart) {
    state.weeklyChart.destroy();
  }

  state.weeklyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: days,
      datasets: [{
        label: 'Messages',
        data: dayCounts,
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        hoverBackgroundColor: 'rgba(96, 165, 250, 0.9)',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0f172a',
          titleColor: '#e2e8f0',
          bodyColor: '#60a5fa',
          borderColor: '#334155',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          ticks: { color: '#64748b', font: { size: 10 } },
          grid: { display: false }
        },
        y: {
          ticks: { color: '#64748b', font: { size: 9 } },
          grid: { color: 'rgba(51, 65, 85, 0.3)' }
        }
      }
    }
  });
}

// Search & Filter Listeners
messageSearchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  updateView();
});

filterMediaBtn.addEventListener('click', () => {
  state.mediaOnlyFilter = !state.mediaOnlyFilter;
  filterMediaBtn.classList.toggle('bg-amber-500/20', state.mediaOnlyFilter);
  filterMediaBtn.classList.toggle('border-amber-500/50', state.mediaOnlyFilter);
  filterMediaBtn.classList.toggle('text-amber-300', state.mediaOnlyFilter);
  updateView();
});

filterStartDate.addEventListener('change', (e) => {
  state.startDateFilter = e.target.value;
  updateView();
});

// Export Dropdown
exportBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  exportMenu.classList.toggle('hidden');
});

document.addEventListener('click', () => {
  exportMenu.classList.add('hidden');
});

// Export Generators
function getFilteredMessagesForExport() {
  return state.parsedData.messages.filter(m => {
    if (m.isSystem) return false;
    if (state.selectedMember && m.sender !== state.selectedMember) return false;
    if (state.mediaOnlyFilter && !m.isMedia) return false;
    if (state.searchQuery && !m.message.toLowerCase().includes(state.searchQuery.toLowerCase())) return false;
    if (state.startDateFilter && m.isoDate && m.isoDate < state.startDateFilter) return false;
    return true;
  });
}

function downloadFile(content, fileName, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// CSV Export
exportCsvBtn.addEventListener('click', () => {
  const msgs = getFilteredMessagesForExport();
  const targetLabel = state.selectedMember ? state.selectedMember.replace(/[^a-zA-Z0-9_-]/g, '_') : 'all_members';

  // UTF-8 BOM so Excel opens it with proper encoding
  let csv = '\uFEFF"Date","Time","Sender","Message"\n';
  msgs.forEach(m => {
    const escapedMsg = m.message.replace(/"/g, '""');
    const escapedSender = m.sender.replace(/"/g, '""');
    csv += `"${m.date}","${m.time}","${escapedSender}","${escapedMsg}"\n`;
  });

  downloadFile(csv, `whatsapp_extract_${targetLabel}.csv`, 'text/csv;charset=utf-8;');
});

// JSON Export
exportJsonBtn.addEventListener('click', () => {
  const msgs = getFilteredMessagesForExport();
  const targetLabel = state.selectedMember ? state.selectedMember.replace(/[^a-zA-Z0-9_-]/g, '_') : 'all_members';
  const json = JSON.stringify(msgs, null, 2);
  downloadFile(json, `whatsapp_extract_${targetLabel}.json`, 'application/json');
});

// Clean Text Export
exportTxtBtn.addEventListener('click', () => {
  const msgs = getFilteredMessagesForExport();
  const targetLabel = state.selectedMember ? state.selectedMember.replace(/[^a-zA-Z0-9_-]/g, '_') : 'all_members';

  let txt = `WhatsApp Chat Extract - ${state.selectedMember || 'All Members'}\n`;
  txt += `Generated on: ${new Date().toLocaleString()}\n`;
  txt += `Total Messages: ${msgs.length}\n`;
  txt += '-----------------------------------------------------------\n\n';

  msgs.forEach(m => {
    txt += `[${m.date} ${m.time}] ${m.sender}:\n${m.message}\n\n`;
  });

  downloadFile(txt, `whatsapp_extract_${targetLabel}.txt`, 'text/plain;charset=utf-8;');
});

// Reset Button
resetBtn.addEventListener('click', () => {
  state.parsedData = null;
  state.selectedMember = null;
  fileInput.value = '';
  dashboardSection.classList.add('hidden');
  resetBtn.classList.add('hidden');
  uploadSection.classList.remove('hidden');
});

// Load Demo Sample Chat
loadSampleBtn.addEventListener('click', () => {
  const sampleChat = `15/01/2026, 09:15 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
15/01/2026, 09:16 - Alex Rivera: Good morning everyone! Let's kick off the planning session for Q1.
15/01/2026, 09:17 - Priya Sharma: Morning Alex! I've prepared the analytics report from last quarter.
15/01/2026, 09:18 - David Chen: Great, can you share the presentation link?
15/01/2026, 09:20 - Priya Sharma: <Media omitted>
15/01/2026, 09:21 - Priya Sharma: Attached above. Check slide 4 for user growth numbers.
15/01/2026, 09:25 - Alex Rivera: Growth is up 42% compared to last year. Fantastic work team!
15/01/2026, 10:02 - David Chen: What about our server infrastructure costs?
Are we staying within budget or do we need to optimize our cloud database?
15/01/2026, 10:05 - Alex Rivera: We migrated the database last week.
Costs decreased by nearly 18% already.
15/01/2026, 11:30 - Priya Sharma: That's awesome news. I will update the finance team today.
15/01/2026, 14:15 - David Chen: <Media omitted>
15/01/2026, 14:16 - David Chen: Here is the updated architecture diagram.
15/01/2026, 16:45 - Alex Rivera: Looking sharp. Let's reconvene tomorrow at 10 AM.
15/01/2026, 16:46 - Priya Sharma: Sounds good!
15/01/2026, 16:50 - David Chen: See you all tomorrow!`;

  loadChatContent(sampleChat);
});

// Helpers
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Initial icon render
refreshIcons();
