# ContextTab - Project Workspace Manager

ContextTab is a productivity extension designed to manage your browser tabs based on projects/contexts. It helps you switch between different workflows seamlessly and keeps your browser organized.

## Features

-   **Project-Based Management**: Group tabs into "Contexts" or "Projects" (e.g., Work, Personal, Research).
-   **Deep Freeze**: Suspend tabs in inactive contexts to save memory and CPU.
-   **Side Panel Integration**: Easily manage your contexts from the Chrome Side Panel.
-   **Workspace Persistence**: Your contexts, identifying the active tabs, are saved and restored automatically.

## Technologies Used

-   **Frontend**: HTML, CSS, JavaScript
-   **Extension**: Chrome Extension Manifest V3
-   **APIs**: `chrome.tabGroups`, `chrome.sidePanel`, `chrome.storage`

## Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/yourusername/context-tab-manager.git
    ```
2.  Open Chrome and navigate to `chrome://extensions/`.
3.  Enable **Developer mode**.
4.  Click **Load unpacked** and select the `context-tab` directory.

## Usage

-   Open the Side Panel in Chrome and select "ContextTab".
-   Create a new context for your current task.
-   Move tabs into this context or switch to another context to hide current tabs and restore the other one's environment.
