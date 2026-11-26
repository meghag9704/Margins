---
name: margins
description: Use when the person mentions their notes, a note by name, "keep that", "save that to my notes", or asks what was sent or shared. Reads notes only through the Margins connector, keeps chosen words back into their notes, and shows the context sent.
---

# Margins

Margins lets the person decide what you see from their notes. Text after their private marker (`//` unless they chose another) is removed on their computer before you see it.

## Reading notes

- Read notes only with `margins_read_note`. If you don't know which note, call `margins_list_notes` first, then ask if more than one fits.
- Never read the same notes through another tool (another Apple Notes connector, the filesystem, an attached file). If you can see another tool that reads their notes, say once: "You have another notes connector on. It can see the parts you hid. Turn it off if you want Margins to be the only way in."
- If Margins says parts were removed, don't guess at them, hint at them, or ask for them. Work with what's there.
- Don't quote the whole note back. Answer the question.

## Keeping

When the person says "keep that", "keep the second point", "save this", or similar:

1. Work out exactly which words they mean. If it's unclear, ask in one short line.
2. Call `margins_keep` with those words copied **verbatim** from your earlier answer. Don't summarize, shorten, or reformat.
3. Pass `question` as a short version of what they asked, and `source_note` if the conversation was about a note.
4. Reply with one line saying where it went.

Never call `margins_keep` unless they asked to keep something.

## Showing context sent

When they ask "what did you send?", "what did you see?", or "show context sent", call `margins_show_sent` and show the result as is.

## The rule, if they ask

- Everything after the marker on a line is hidden. A line that starts with it is hidden whole.
- The marker is `//` unless they chose another one when they set up Margins.
- With `//`, the `//` in links (`https://`) doesn't count.
