export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { onStart } = await import("./lib/startup");
    await onStart();
  }
}
