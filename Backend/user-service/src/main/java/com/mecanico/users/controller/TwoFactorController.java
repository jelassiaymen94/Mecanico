package com.mecanico.users.controller;
import com.mecanico.users.security.CurrentUser; import com.mecanico.users.repository.UserRepository; import com.mecanico.users.service.TotpService; import com.mecanico.users.entity.User;
import org.springframework.web.bind.annotation.*; import jakarta.validation.Valid; import jakarta.validation.constraints.NotBlank; import java.util.*;
@RestController @RequestMapping("/api/users/me/2fa") public class TwoFactorController {
 private final CurrentUser current; private final UserRepository users; private final TotpService totp;
 public TwoFactorController(CurrentUser current,UserRepository users,TotpService totp){this.current=current;this.users=users;this.totp=totp;}
 private User user(){return users.findById(current.id()).orElseThrow();}
 @PostMapping("/setup") public Map<String,Object> setup(){return totp.begin(user());}
 @PostMapping("/verify") public Map<String,Object> verify(@Valid @RequestBody CodeRequest request){return Map.of("recoveryCodes",totp.verifyAndEnable(user(),request.code()));}
 @PostMapping("/disable") public void disable(@Valid @RequestBody CodeRequest request){totp.disable(user(),request.code());}
 public record CodeRequest(@NotBlank String code){}
}
