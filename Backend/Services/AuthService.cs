using Backend.Auth;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: all the sign-in rules live here.
    public class AuthService : IAuthService
    {
        // How long a token stays valid.
        private static readonly TimeSpan NormalSession = TimeSpan.FromHours(12);
        private static readonly TimeSpan KeepSignedInSession = TimeSpan.FromDays(30);

        // How many wrong passwords an account takes before it is shut for a
        // while. Five leaves room for ordinary mistyping, and is few enough that
        // working through a list of likely passwords gets nowhere.
        private const int MaxAttempts = 5;
        private static readonly TimeSpan LockFor = TimeSpan.FromMinutes(15);

        private readonly IUserRepository _users;
        private readonly TokenService _tokens;
        private readonly IAuditService _audit;

        public AuthService(IUserRepository users, TokenService tokens, IAuditService audit)
        {
            _users = users;
            _tokens = tokens;
            _audit = audit;
        }

        public async Task<AuthResult> LoginAsync(LoginDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Username) || string.IsNullOrWhiteSpace(dto.Password))
                return new AuthResult(false, 400, "Enter your username and password.", null);

            var user = await _users.GetByUsernameAsync(dto.Username.Trim());

            // An unknown username gets the same answer as a wrong password, so
            // this endpoint cannot be used to find out which usernames exist.
            // Nothing is recorded for it either: otherwise anyone could fill the
            // audit trail just by guessing names that are not there.
            if (user is null)
                return new AuthResult(false, 401, "Invalid username or password.", null);

            // A locked account is turned away before the password is looked at,
            // so attempts made during a lockout cannot keep extending it.
            if (user.LockedUntil is { } until && until > DateTime.UtcNow)
            {
                var minutes = Math.Max(1, (int)Math.Ceiling((until - DateTime.UtcNow).TotalMinutes));
                return new AuthResult(false, 423,
                    $"Too many failed attempts. Try again in {minutes} minute(s).", null);
            }

            if (!BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
                return await FailAsync(user);

            // Checked after the password on purpose. Someone who does not know
            // the password should not learn from the message whether the account
            // exists and is merely switched off.
            if (!user.IsActive)
                return new AuthResult(false, 403, "This account is inactive.", null);

            // A clean sign-in clears whatever was being counted against it.
            user.FailedLoginAttempts = 0;
            user.LockedUntil = null;

            var expiresUtc = DateTime.UtcNow.Add(dto.KeepSignedIn ? KeepSignedInSession : NormalSession);
            var token = _tokens.CreateToken(user, expiresUtc);

            await using var transaction = await _audit.BeginIfNeededAsync();

            await _users.UpdateLastLoginAsync(user);
            await _audit.RecordAsync(
                "SignedIn", "Auth", $"{user.FullName} signed in",
                user.UserID, user.FullName, user.Role, user.UserID, user.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            return new AuthResult(true, 200, null, new AuthResponseDto
            {
                Token = token,
                UserID = user.UserID,
                Username = user.Username,
                FullName = user.FullName,
                Role = user.Role,
                ProfilePicture = user.ProfilePicture
            });
        }

        // A wrong password on an account that does exist. The count is kept on
        // the account itself, so it survives a restart and cannot be shaken off
        // by reconnecting.
        private async Task<AuthResult> FailAsync(User user)
        {
            user.FailedLoginAttempts++;

            var nowLocked = user.FailedLoginAttempts >= MaxAttempts;
            if (nowLocked)
            {
                user.LockedUntil = DateTime.UtcNow.Add(LockFor);

                // The count starts again, so the next lockout needs another five
                // wrong attempts rather than one.
                user.FailedLoginAttempts = 0;
            }

            await using var transaction = await _audit.BeginIfNeededAsync();

            await _users.SaveAsync();

            // Recorded against the account that was aimed at, with no acting
            // user, because nobody is signed in. Only accounts that exist reach
            // this point, and the lockout caps how many lines this can add.
            await _audit.RecordAsync(
                nowLocked ? "Locked" : "SignInFailed", "Auth",
                nowLocked
                    ? $"{user.Username} locked after {MaxAttempts} failed sign-in attempts"
                    : $"Failed sign-in for {user.Username}",
                null, user.Username, user.Role, user.UserID, user.FullName);

            if (transaction is not null) await transaction.CommitAsync();

            // Telling someone their account is locked does admit the account
            // exists. The alternative is a person who cannot sign in and is told
            // nothing about why, so the plainer message wins.
            return nowLocked
                ? new AuthResult(false, 423,
                    $"Too many failed attempts. This account is locked for {LockFor.TotalMinutes:0} minutes.",
                    null)
                : new AuthResult(false, 401, "Invalid username or password.", null);
        }
    }
}
