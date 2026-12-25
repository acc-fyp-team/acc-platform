using System.Security.Cryptography;
using Backend.Models.DTOs;
using Backend.Models.Entities;
using Backend.Repositories;

namespace Backend.Services
{
    // Service layer: all the rules about users live here.
    public class UserService : IUserService
    {
        private const int MinPasswordLength = 8;
        private const string AdminRole = "Admin";

        private readonly IUserRepository _users;

        public UserService(IUserRepository users)
        {
            _users = users;
        }

        public async Task<List<UserDto>> GetAllAsync() =>
            (await _users.GetAllAsync()).Select(ToDto).ToList();

        public async Task<UserDto?> GetByIdAsync(int id)
        {
            var user = await _users.GetByIdAsync(id);
            return user is null ? null : ToDto(user);
        }

        public async Task<UserResult> CreateAsync(CreateUserDto dto)
        {
            if (dto.Password.Length < MinPasswordLength)
                return new UserResult(false, 400,
                    $"The password must be at least {MinPasswordLength} characters.", null);

            var error = await ValidateAsync(dto.Username, dto.Email, dto.Role, null, currentRole: null);
            if (error is not null)
                return new UserResult(false, 400, error, null);

            var user = new User
            {
                Username = dto.Username.Trim(),
                // The typed password is turned into a hash here and the original is
                // dropped. Hashing only works one way, so even with the whole
                // database nobody can read it back.
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                Email = dto.Email.Trim(),
                FullName = dto.FullName.Trim(),
                Role = dto.Role.Trim(),
                Phone = dto.Phone?.Trim(),
                SecondaryPhone = dto.SecondaryPhone?.Trim(),
                Bio = dto.Bio?.Trim(),
                ProfilePicture = dto.ProfilePicture,
                EmployeeID = dto.EmployeeID,
                IsActive = dto.IsActive,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _users.AddAsync(user);
            await _users.SaveAsync();

            return new UserResult(true, 201, null, ToDto(user));
        }

        public async Task<UserResult> UpdateAsync(int id, UpdateUserDto dto, int currentUserId)
        {
            var user = await _users.GetByIdAsync(id);
            if (user is null)
                return new UserResult(false, 404, "User not found.", null);

            var error = await ValidateAsync(dto.Username, dto.Email, dto.Role, id, currentRole: user.Role);
            if (error is not null)
                return new UserResult(false, 400, error, null);

            // An administrator switching off their own account would lock
            // themselves out with no way back in.
            if (id == currentUserId && !dto.IsActive)
                return new UserResult(false, 400, "You cannot deactivate your own account.", null);

            user.Username = dto.Username.Trim();
            user.Email = dto.Email.Trim();
            user.FullName = dto.FullName.Trim();
            user.Role = dto.Role.Trim();
            user.Phone = dto.Phone?.Trim();
            user.SecondaryPhone = dto.SecondaryPhone?.Trim();
            user.Bio = dto.Bio?.Trim();
            user.ProfilePicture = dto.ProfilePicture;
            user.EmployeeID = dto.EmployeeID;
            user.IsActive = dto.IsActive;
            user.UpdatedAt = DateTime.UtcNow;

            await _users.SaveAsync();

            return new UserResult(true, 200, null, ToDto(user));
        }

        public async Task<UserResult> DeleteAsync(int id, int currentUserId)
        {
            var user = await _users.GetByIdAsync(id);
            if (user is null)
                return new UserResult(false, 404, "User not found.", null);

            if (id == currentUserId)
                return new UserResult(false, 400, "You cannot delete your own account.", null);

            await _users.RemoveWithPermissionsAsync(user);
            await _users.SaveAsync();

            return new UserResult(true, 200, null, null);
        }

        public async Task<PasswordResetResult> ResetPasswordAsync(int id)
        {
            var user = await _users.GetByIdAsync(id);
            if (user is null)
                return new PasswordResetResult(false, 404, "User not found.", null, null);

            var password = GeneratePassword();
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(password);

            // A reset is also the way out of a lockout: whoever asked for it has
            // already proved to an admin that the account is theirs.
            user.FailedLoginAttempts = 0;
            user.LockedUntil = null;
            user.UpdatedAt = DateTime.UtcNow;

            await _users.SaveAsync();

            // The only time the new password exists as readable text. Nothing
            // stores it, so losing it means resetting again.
            return new PasswordResetResult(true, 200, null, password, ToDto(user));
        }

        public async Task<UserResult> UnlockAsync(int id)
        {
            var user = await _users.GetByIdAsync(id);
            if (user is null)
                return new UserResult(false, 404, "User not found.", null);

            user.FailedLoginAttempts = 0;
            user.LockedUntil = null;
            user.UpdatedAt = DateTime.UtcNow;

            await _users.SaveAsync();

            return new UserResult(true, 200, null, ToDto(user));
        }

        // Letters and digits that cannot be confused with each other when read
        // off a screen or said out loud: no O or 0, no l, 1 or I.
        private const string PasswordAlphabet =
            "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

        // Drawn from the cryptographic generator, not Random, because this is
        // somebody's password and must not be guessable from the clock.
        private static string GeneratePassword(int length = 12)
        {
            var chars = new char[length];
            for (var i = 0; i < length; i++)
                chars[i] = PasswordAlphabet[RandomNumberGenerator.GetInt32(PasswordAlphabet.Length)];

            return new string(chars);
        }

        // Shared checks for create and update.
        // currentRole is the role the user already has, so an administrator editing
        // their own details is not blocked by the rule below; it is null on create.
        private async Task<string?> ValidateAsync(
            string username, string email, string role, int? excludeId, string? currentRole)
        {
            if (string.IsNullOrWhiteSpace(role))
                return "A role is required.";

            // Admin is the one role nobody can be given. It is created once, by the
            // seeder, and it passes every permission check without any rows stored -
            // so a second one would be a second unrestricted account, handed out
            // through an ordinary form.
            if (string.Equals(role.Trim(), AdminRole, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(currentRole, AdminRole, StringComparison.OrdinalIgnoreCase))
                return "There can be only one Admin. Choose another role, for example Manager.";

            if (await _users.UsernameExistsAsync(username.Trim(), excludeId))
                return "This username is already taken.";

            if (await _users.EmailExistsAsync(email.Trim(), excludeId))
                return "A user with this email already exists.";

            return null;
        }

        private static UserDto ToDto(User u) => new()
        {
            UserID = u.UserID,
            Username = u.Username,
            Email = u.Email,
            FullName = u.FullName,
            Role = u.Role,
            Phone = u.Phone,
            SecondaryPhone = u.SecondaryPhone,
            Bio = u.Bio,
            ProfilePicture = u.ProfilePicture,
            EmployeeID = u.EmployeeID,
            IsActive = u.IsActive,
            LockedUntil = u.LockedUntil,
            LastLogin = u.LastLogin,
            CreatedAt = u.CreatedAt,
            UpdatedAt = u.UpdatedAt
        };
    }
}
