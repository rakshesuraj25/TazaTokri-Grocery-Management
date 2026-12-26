package com.tazatokri.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tazatokri.common.BadRequestException;
import com.tazatokri.common.InvalidCredentialsException;
import com.tazatokri.user.User;
import com.tazatokri.user.UserRepository;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public LoginResponse login(LoginRequest request) {
        long startNs = System.nanoTime();
        long dbStartNs = startNs;
        User user = userRepository.findByPhone(request.getPhone())
                .orElse(null);
        long dbMs = (System.nanoTime() - dbStartNs) / 1_000_000L;

        if (user == null) {
            long totalMs = (System.nanoTime() - startNs) / 1_000_000L;
            log.info("Login timing: outcome=NOT_FOUND dbLookupMs={} bcryptMs=0 jwtMs=0 totalMs={}", dbMs, totalMs);
            throw new InvalidCredentialsException();
        }

        long bcryptStartNs = System.nanoTime();
        boolean active = user.isActive();
        boolean matches = active && passwordEncoder.matches(request.getPassword(), user.getPasswordHash());
        long bcryptMs = (System.nanoTime() - bcryptStartNs) / 1_000_000L;

        if (!matches) {
            long totalMs = (System.nanoTime() - startNs) / 1_000_000L;
            log.info("Login timing: outcome={} dbLookupMs={} bcryptMs={} jwtMs=0 totalMs={}",
                    active ? "BAD_PASSWORD" : "INACTIVE", dbMs, bcryptMs, totalMs);
            throw new InvalidCredentialsException();
        }

        long jwtStartNs = System.nanoTime();
        String token = jwtService.generateToken(user);
        long jwtMs = (System.nanoTime() - jwtStartNs) / 1_000_000L;
        long totalMs = (System.nanoTime() - startNs) / 1_000_000L;
        String primaryRole = user.getRoles().stream().map(Enum::name).sorted().findFirst().orElse("NONE");
        log.info("Login timing: outcome=SUCCESS role={} dbLookupMs={} bcryptMs={} jwtMs={} totalMs={}",
                primaryRole, dbMs, bcryptMs, jwtMs, totalMs);

        return new LoginResponse(token, "Bearer", jwtService.getExpirationMinutes(user),
                user.getId(), user.getFullName(), user.getRoles(), user.getAvatar());
    }

    @Transactional
    public void changePassword(String authenticatedPhone, ChangePasswordRequest request) {
        if (authenticatedPhone == null || authenticatedPhone.isBlank()) {
            throw new InvalidCredentialsException();
        }
        User user = userRepository.findByPhone(authenticatedPhone)
                .orElseThrow(InvalidCredentialsException::new);

        if (!user.isActive()
                || !passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BadRequestException("Current password is incorrect");
        }

        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BadRequestException("New password must be different from your current password");
        }

        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }
}