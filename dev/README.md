# Local testing on Windows (unsupported by Home Assistant, works for a smoke test)

    python -m venv .venv
    .venv\Scripts\python -m pip install homeassistant
    mkdir test-config\custom_components
    xcopy /E /I custom_components\wallpage test-config\custom_components\wallpage
    (configuration.yaml with `demo:` and `http: server_port: 8124`)
    .venv\Scripts\python dev\run_windows.py .\test-config

`run_windows.py` stubs the four POSIX-only bits (fcntl, resource, signal handlers, two
audio packages that do not compile on Windows). Then onboard at http://127.0.0.1:8124,
add the Wall Page integration and open "Wall pages" in the sidebar.
