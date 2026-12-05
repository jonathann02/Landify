namespace Landify.Application.Auth;

public record AuthResult(string? Token)
{
    public bool Succeeded => Token is not null;
}
