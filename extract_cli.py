"""
WhatsApp Group Member Message Extractor (CLI Utility)
Extracts all messages of any specific person from an exported WhatsApp group chat.
"""

import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

# Match Android and iOS formats:
# Android: 15/01/2026, 14:30 - Sender: Message
# iOS:     [15/01/2026, 2:30:15 PM] Sender: Message
ANDROID_REGEX = re.compile(
    r"^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*[-–]\s*(.*)$"
)
IOS_REGEX = re.compile(
    r"^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*(.*)$"
)
SENDER_REGEX = re.compile(r"^([^:\n\r]+):\s*([\s\S]*)$")


def clean_line(line: str) -> str:
    # Clean left-to-right marks and non-breaking spaces
    line = re.sub(r"[\u200e\u200f\u202a-\u202e]", "", line)
    return line.replace("\u202f", " ").replace("\u00a0", " ").rstrip()


def parse_chat(file_path: str):
    messages = []
    members_counter = Counter()
    current_msg = None

    with open(file_path, "r", encoding="utf-8", errors="replace") as f:
        for line in f:
            line = clean_line(line)
            if not line:
                continue

            date, time, content = None, None, None
            m_android = ANDROID_REGEX.match(line)
            m_ios = IOS_REGEX.match(line)

            if m_android:
                date, time, content = m_android.groups()
            elif m_ios:
                date, time, content = m_ios.groups()

            if date and time and content is not None:
                sender_match = SENDER_REGEX.match(content)
                if sender_match:
                    sender, text = sender_match.groups()
                    sender = sender.strip()
                    current_msg = {
                        "date": date,
                        "time": time,
                        "sender": sender,
                        "message": text,
                    }
                    messages.append(current_msg)
                    members_counter[sender] += 1
                else:
                    # System message
                    current_msg = None
            else:
                # Continuation of multi-line message
                if current_msg:
                    current_msg["message"] += "\n" + line

    return messages, members_counter


def main():
    parser = argparse.ArgumentParser(
        description="Extract messages of any member from a WhatsApp group export."
    )
    parser.add_argument("file", help="Path to exported WhatsApp .txt file")
    parser.add_argument(
        "-p", "--person", help="Filter by specific member name (partial match supported)"
    )
    parser.add_argument(
        "-l", "--list", action="store_true", help="List all members in the group"
    )
    parser.add_argument("-o", "--output", help="Save output to a CSV or JSON file")

    args = parser.parse_args()

    file_path = Path(args.file)
    if not file_path.exists():
        print(f"Error: File not found at '{file_path}'")
        sys.exit(1)

    print(f"Parsing '{file_path.name}'...")
    messages, members = parse_chat(str(file_path))
    print(f"Total user messages found: {len(messages)}")
    print(f"Total distinct members: {len(members)}\n")

    if args.list or not args.person:
        print("--- Group Members List ---")
        for rank, (name, count) in enumerate(members.most_common(), 1):
            print(f"{rank:2d}. {name:<30} ({count} messages)")
        if not args.person:
            print("\nTip: Run with -p \"Member Name\" to extract their messages.")
            return

    # Filter messages
    target = args.person.lower()
    filtered = [m for m in messages if target in m["sender"].lower()]

    print(f"\nExtracted {len(filtered)} messages from members matching '{args.person}':")
    print("=" * 60)

    # Show preview in console
    for m in filtered[:10]:
        preview = m["message"].replace("\n", " ")
        if len(preview) > 80:
            preview = preview[:77] + "..."
        print(f"[{m['date']} {m['time']}] {m['sender']}: {preview}")

    if len(filtered) > 10:
        print(f"... and {len(filtered) - 10} more messages.")

    # Export if requested
    if args.output:
        out_path = Path(args.output)
        if out_path.suffix.lower() == ".json":
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(filtered, f, indent=2, ensure_ascii=False)
            print(f"\nSaved {len(filtered)} messages to '{out_path}' (JSON)")
        else:
            with open(out_path, "w", newline="", encoding="utf-8-sig") as f:
                writer = csv.DictWriter(
                    f, fieldnames=["date", "time", "sender", "message"]
                )
                writer.writeheader()
                writer.writerows(filtered)
            print(f"\nSaved {len(filtered)} messages to '{out_path}' (CSV)")


if __name__ == "__main__":
    main()
