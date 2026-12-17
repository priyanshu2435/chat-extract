/**
 * WhatsApp Chat Export Parser
 * Supports both Android and iOS exports, 12h/24h time, multi-line messages,
 * unicode characters (\u200e, \u202f), and system notifications.
 */

class WhatsAppParser {
  constructor() {
    // Regex for Android format: "DD/MM/YYYY, HH:MM - Sender: Message"
    // Handles variations with AM/PM, dashes, dots, or slashes in dates.
    this.androidRegex = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*[-–]\s*(.*)$/;

    // Regex for iOS format: "[DD/MM/YYYY, HH:MM:SS] Sender: Message"
    this.iosRegex = /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*(.*)$/;

    // Sub-regex to distinguish sender from message
    this.senderRegex = /^([^:\n\r]+):\s*([\s\S]*)$/;
  }

  /**
   * Cleans hidden unicode characters often added by iOS/Android exports
   */
  cleanLine(line) {
    return line
      .replace(/[\u200e\u200f\u202a-\u202e]/g, '') // bidirectional control characters
      .replace(/\u202f|\u00a0/g, ' ')               // non-breaking and narrow spaces
      .trimEnd();
  }

  /**
   * Parses time string into 24-hour integer (0-23)
   */
  parseHour(timeStr) {
    try {
      const isPM = /pm/i.test(timeStr);
      const isAM = /am/i.test(timeStr);
      const cleanTime = timeStr.replace(/[^\d:]/g, '');
      const parts = cleanTime.split(':');
      let hour = parseInt(parts[0], 10);

      if (isPM && hour < 12) hour += 12;
      if (isAM && hour === 12) hour = 0;
      return hour;
    } catch (e) {
      return 12;
    }
  }

  /**
   * Attempts to parse raw date string into a unified YYYY-MM-DD format
   */
  standardizeDate(dateStr) {
    const parts = dateStr.split(/[\/.-]/);
    if (parts.length !== 3) return dateStr;

    let d = parts[0];
    let m = parts[1];
    let y = parts[2];

    if (y.length === 2) y = '20' + y;
    // Format to YYYY-MM-DD (assuming DD/MM/YYYY standard, with basic heuristic)
    if (parseInt(d, 10) > 12 && parseInt(m, 10) <= 12) {
      // Definitely DD/MM/YYYY
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    } else if (parseInt(m, 10) > 12 && parseInt(d, 10) <= 12) {
      // Definitely MM/DD/YYYY
      return `${y}-${d.padStart(2, '0')}-${m.padStart(2, '0')}`;
    }
    // Default fallback assumption: DD/MM/YYYY
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  /**
   * Checks if message is media or attachment placeholder
   */
  isMedia(text) {
    const lower = text.toLowerCase();
    return (
      lower.includes('<media omitted>') ||
      lower.includes('image omitted') ||
      lower.includes('video omitted') ||
      lower.includes('document omitted') ||
      lower.includes('audio omitted') ||
      lower.includes('sticker omitted') ||
      lower.includes('(file attached)') ||
      lower.includes('photo omitted')
    );
  }

  /**
   * Parses complete chat export text
   */
  parse(rawText) {
    const lines = rawText.split(/\r?\n/);
    const messages = [];
    const membersMap = new Map(); // name -> { count, mediaCount, wordCount }
    let currentMsg = null;
    let msgId = 1;

    for (let i = 0; i < lines.length; i++) {
      const line = this.cleanLine(lines[i]);
      if (!line) continue;

      let date = null;
      let time = null;
      let content = null;

      const androidMatch = line.match(this.androidRegex);
      const iosMatch = line.match(this.iosRegex);

      if (androidMatch) {
        date = androidMatch[1];
        time = androidMatch[2];
        content = androidMatch[3];
      } else if (iosMatch) {
        date = iosMatch[1];
        time = iosMatch[2];
        content = iosMatch[3];
      }

      if (date && time && content !== null) {
        // Line matched a new message timestamp
        const senderMatch = content.match(this.senderRegex);

        if (senderMatch) {
          // Normal user message
          const sender = senderMatch[1].trim();
          const messageText = senderMatch[2];
          const isMediaMsg = this.isMedia(messageText);
          const hour = this.parseHour(time);
          const isoDate = this.standardizeDate(date);

          currentMsg = {
            id: msgId++,
            date: date,
            time: time,
            isoDate: isoDate,
            hour: hour,
            sender: sender,
            message: messageText,
            isMedia: isMediaMsg,
            isSystem: false
          };
          messages.push(currentMsg);

          // Track member stats
          if (!membersMap.has(sender)) {
            membersMap.set(sender, {
              name: sender,
              totalMessages: 0,
              mediaCount: 0,
              wordCount: 0
            });
          }
          const memberStats = membersMap.get(sender);
          memberStats.totalMessages++;
          if (isMediaMsg) memberStats.mediaCount++;
          if (!isMediaMsg && messageText.trim()) {
            memberStats.wordCount += messageText.trim().split(/\s+/).length;
          }
        } else {
          // System message (e.g. Encryption notice, user joined/left)
          currentMsg = {
            id: msgId++,
            date: date,
            time: time,
            isoDate: this.standardizeDate(date),
            hour: this.parseHour(time),
            sender: 'SYSTEM',
            message: content.trim(),
            isMedia: false,
            isSystem: true
          };
          messages.push(currentMsg);
        }
      } else {
        // Continuation of multi-line message
        if (currentMsg && !currentMsg.isSystem) {
          currentMsg.message += '\n' + line;
          // Update word count for the member
          if (!currentMsg.isMedia && membersMap.has(currentMsg.sender)) {
            const memberStats = membersMap.get(currentMsg.sender);
            memberStats.wordCount += line.trim().split(/\s+/).length;
          }
        }
      }
    }

    // Convert membersMap to sorted array by message count descending
    const members = Array.from(membersMap.values()).sort(
      (a, b) => b.totalMessages - a.totalMessages
    );

    return {
      messages,
      members,
      totalCount: messages.filter(m => !m.isSystem).length,
      dateRange: this.getDateRange(messages)
    };
  }

  getDateRange(messages) {
    const valid = messages.filter(m => m.isoDate);
    if (valid.length === 0) return { start: '-', end: '-' };
    return {
      start: valid[0].date,
      end: valid[valid.length - 1].date
    };
  }
}

// Expose globally in browser or Node.js environment
if (typeof window !== 'undefined') {
  window.WhatsAppParser = WhatsAppParser;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = WhatsAppParser;
}
