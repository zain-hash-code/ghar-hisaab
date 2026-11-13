import { readFileSync } from "node:fs";
import path from "node:path";

// Stop the test server directly on Windows, where killing the launcher may leave
// its child holding the SQLite engine open. The test runner creates this PID file
// in its freshly reset data folder on every run.
export default function teardown() {
  try {
    const pid = Number(readFileSync(path.resolve("data-test/server.pid"), "utf8"));
    if (Number.isInteger(pid) && pid > 0) process.kill(pid);
  } catch (error) {
    if (error.code !== "ESRCH" && error.code !== "ENOENT") throw error;
  }
}
