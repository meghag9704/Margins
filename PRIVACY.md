# Privacy

## Margins collects nothing

There is no Margins server, account or analytics. Nothing about you or your notes is sent to the people who make Margins.

## What leaves your computer

| Part | What it reads | What goes to the AI | Where your records stay |
| --- | --- | --- | --- |
| Connector (Mac, Windows) | Only the Apple Notes folder and/or files folder you chose | Only the visible text of the notes Claude asks for | The log is at `~/Margins/sent-log.md`. Kept items go into your notes |
| Google Docs sidebar | Only the doc that's open | Nothing directly. It copies the visible text for you to paste, or opens your AI with it filled in | The Sent log is in your Google account. Kept items go into the doc |
| iPhone shortcuts | Only the text you share to it | The visible text and your question | The Margins Log and Kept notes in Apple Notes |

Private text is removed **on your device, before** anything goes to the AI.

## What Margins can't control

- **Other ways in.** If the AI can also reach your notes through another connector, an attached file or a pasted note, it sees everything. Turn other notes connectors off.
- **After sending.** Once text reaches Claude, ChatGPT, Gemini or Copilot, that company's retention and training settings apply.
- **Prefilled links.** When Margins opens your AI with the message filled in, the text is in the link. Your browser history keeps it like any other link you open.
- **Google Docs permissions.** The sidebar only asks Google for access to the doc that's open.

## Questions or problems

[Open an issue](../../issues/new/choose).
