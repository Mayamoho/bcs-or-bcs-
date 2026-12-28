// Next.js runs this file before its router starts. That matters here: the browser tells its listeners
// about the Back button in the order in which they were added, and a running exam must be the first.
import { onStep } from "@/lib/back";

window.addEventListener("popstate", onStep);
