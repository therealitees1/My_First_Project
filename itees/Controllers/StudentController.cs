using Microsoft.AspNetCore.Mvc;
using itees.Models;
using itees.Data;
using System.Linq;
[ApiController]
[Route("api/students")]
public class StudentsController : ControllerBase
{
private readonly AppDbContext _context;

public StudentsController(AppDbContext context)
{
_context = context;
}

[HttpGet]
public IActionResult Get()
{
return Ok(_context.Students.ToList());
}

[HttpPost]
public IActionResult Post(Student student)
{
_context.Students.Add(student);
_context.SaveChanges();
return Ok(student);
}

[HttpDelete("{id}")]
public IActionResult Delete(int id)
{
var student = _context.Students.Find(id);
if (student == null) return NotFound();

_context.Students.Remove(student);
_context.SaveChanges();
return Ok();
}
}