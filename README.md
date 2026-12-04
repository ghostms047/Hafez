# Hafez

Hafez is an offline-first PC desktop study companion for school and university students.

## Current direction

Hafez is **not an AI application at this stage**. Core functionality must work locally without an account, cloud service, API key, or LLM.

### Core modules

- **Study Mode**
  - Focus/fullscreen study sessions
  - Configurable Pomodoro
  - Break periods
  - Feynman learning mode using deterministic/local text comparison
- **Tasks**
  - Advanced To-Do system
  - Priorities, deadlines, reminders, alarms, recurring tasks, subtasks, tags, attachments and study-session linking
- **VSnote**
  - Visual study-note editor inspired by the workflow of VS Code
  - Document pages, rich text, images, shapes, arrows, tables, mind maps, diagrams, templates and typography controls
  - Export architecture for PDF, PNG/JPG, DOCX, PPTX, HTML, Markdown and TXT
- **MiniNote**
  - Floating, resizable, always-on-top study-note window
  - Opacity, zoom, pinning and quick hide/show
  - Familiarity Mode for keeping selected study material subtly visible while using other applications
- **Calendar**
  - Tasks, deadlines, study sessions, exams and reminders
- **Progress**
  - Study time, task completion, sessions, subject distribution and streaks
- **Files**
  - Local organization of notes, attachments, PDFs, images and exports

## Design

Hafez has two eye-friendly themes:

- Light: soft light-gray/warm surfaces, controlled contrast
- Dark: charcoal/dark-gray surfaces, non-pure-white text

Avoid neon, excessive gradients, excessive glassmorphism, flashy effects and generic AI-dashboard aesthetics.

The product should feel like professional productivity software designed for long study sessions.

## Platform

PC/Desktop first, especially Windows. Support resizable windows, fullscreen, minimize/maximize/restore, system tray, keyboard/mouse interaction and multiple monitors.

## Privacy

Study material stays local by default. No automatic uploads or unnecessary telemetry.

## Creator

**Ghost**

The creator section inside the app should identify the creator as Ghost and expose only the public Telegram username configured by the project owner.

## Development priorities

1. Application shell and theme system
2. Navigation and Home
3. Tasks
4. Study Mode + Pomodoro
5. Feynman
6. VSnote basic editor
7. MiniNote
8. Local persistence
9. Calendar
10. Progress
11. Export
12. Advanced VSnote

Do not create fake buttons or pretend unfinished functionality works. If something is not implemented, mark it clearly.

## Collaboration

This repository is designed to be continued by multiple Claude accounts. Read `PROJECT_STATUS.txt` before starting work and update it after every meaningful task.

