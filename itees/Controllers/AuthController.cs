using Microsoft.AspNetCore.Mvc;
using itees.Models;
using itees.Data;
using System.Linq;
[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
private readonly AppDbContext _context;

public AuthController(AppDbContext context)
{
_context = context;
}

[HttpPost("login")]
public IActionResult Login(User login)
{
var user = _context.Users
.FirstOrDefault(u => u.Username == login.Username && u.Password == login.Password);

if (user == null)
return Unauthorized("Invalid credentials");

return Ok(new { message = "Login successful", user.Id, user.Username });
}
}