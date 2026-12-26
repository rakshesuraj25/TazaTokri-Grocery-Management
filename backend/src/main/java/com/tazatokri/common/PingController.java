package com.tazatokri.common;

import com.tazatokri.user.UserRepository;
import java.util.HashMap;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class PingController {

    private final UserRepository users;

    public PingController(UserRepository users) {
        this.users = users;
    }

    @GetMapping("/ping")
    public Map<String, String> ping() {
        return Map.of("app", "TazaTokri", "status", "running");
    }
    
    /** Who is signed in. The website asks this when it opens, so a new name or picture reaches every device. */
    @GetMapping("/me")
    public Map<String, Object> me(org.springframework.security.core.Authentication auth) {
        Map<String, Object> me = new HashMap<>();
        me.put("phone", auth.getName());
        me.put("roles", auth.getAuthorities().toString());
        users.findByPhone(auth.getName()).ifPresent(user -> {
            me.put("userId", user.getId());
            me.put("fullName", user.getFullName());
            me.put("avatar", user.getAvatar());
        });
        return me;
    }
}