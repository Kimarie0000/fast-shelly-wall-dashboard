"""Local smoke-test launcher: Home Assistant core on Windows (unsupported, test only)."""
import sys, types
fc = types.ModuleType("fcntl"); fc.LOCK_EX = 2; fc.LOCK_NB = 4; fc.flock = lambda *a: None
sys.modules["fcntl"] = fc
rs = types.ModuleType("resource"); rs.RLIMIT_NOFILE = 7; rs.getrlimit = lambda *a: (4096, 4096); rs.setrlimit = lambda *a: None
sys.modules["resource"] = rs
pv = types.ModuleType("pymicro_vad"); pv.MicroVad = type("MicroVad", (), {}); sys.modules["pymicro_vad"] = pv
ps = types.ModuleType("pyspeex_noise"); ps.AudioProcessor = type("AudioProcessor", (), {}); sys.modules["pyspeex_noise"] = ps
import homeassistant.helpers.signal as hsig
hsig.async_register_signal_handling = lambda hass: None
import homeassistant.__main__ as m
m.validate_os = lambda: None
sys.argv = ["hass", "--config", sys.argv[1], "--skip-pip-packages", "all"]
sys.exit(m.main())
