export async function GET() {
  return Response.json({
    ok: true,
    layer: "server",
    message: "Запрос прошел от браузера до серверного маршрута",
  });
}
