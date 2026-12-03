package com.mecanico.users.config;

import com.mecanico.users.entity.AddressLabel;
import com.mecanico.users.entity.User;
import com.mecanico.users.entity.UserAddress;
import com.mecanico.users.entity.UserRole;
import com.mecanico.users.entity.UserStatus;
import com.mecanico.users.repository.UserAddressRepository;
import com.mecanico.users.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Component
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final String DEMO_PASSWORD = "Password123!";

    private final UserRepository users;
    private final UserAddressRepository addresses;
    private final PasswordEncoder passwordEncoder;

    @Value("${mecanico.seed.enabled:true}")
    private boolean enabled;

    public DemoDataSeeder(UserRepository users, UserAddressRepository addresses, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.addresses = addresses;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!enabled) {
            return;
        }
        if (users.count() > 0) {
            log.info("Users already present - demo users not seeded.");
            return;
        }

        User admin = user("admin@mecanico.tn", "Amine", "Ben Salah", "+216 20 111 111",
                UserRole.ADMIN, UserStatus.ACTIVE, "Mecanico",
                "Platform administrator and fleet supervisor.", LocalDate.of(1990, 1, 15));
        User driver = user("driver@mecanico.tn", "Yassine", "Trabelsi", "+216 21 222 222",
                UserRole.DRIVER, UserStatus.ACTIVE, null,
                "Driver, car enthusiast and Mecanico beta tester.", LocalDate.of(1994, 5, 12));
        User driver2 = user("driver2@mecanico.tn", "Salma", "Khaled", "+216 22 333 333",
                UserRole.DRIVER, UserStatus.ACTIVE, null,
                "Driver of a 2017 Renault Clio.", LocalDate.of(1996, 9, 3));
        User fleet = user("fleet@mecanico.tn", "Nizar", "Gharbi", "+216 23 444 444",
                UserRole.FLEET_MANAGER, UserStatus.ACTIVE, "Tunis Fleet Services",
                "Manages a small corporate fleet in Tunis.", LocalDate.of(1988, 3, 21));
        User provider = user("provider@mecanico.tn", "Karim", "Mansour", "+216 24 555 555",
                UserRole.PROVIDER, UserStatus.ACTIVE, "Garage Central Tunis",
                "Independent garage: servicing, repairs and inspections.", LocalDate.of(1985, 7, 8));
        user("pending@mecanico.tn", "Ines", "Ayari", "+216 25 666 666",
                UserRole.DRIVER, UserStatus.PENDING, null,
                "Registration awaiting administrator approval.", LocalDate.of(1998, 12, 19));

        address(driver, AddressLabel.HOME, "Yassine Trabelsi", "+216 21 222 222",
                "12 Rue du Lac Turkana", "Tunis", "Tunis", "1053", true);
        address(driver, AddressLabel.WORK, "Yassine Trabelsi", "+216 21 222 222",
                "Avenue Habib Bourguiba, Immeuble Le Palace", "Tunis", "Tunis", "1001", false);
        address(fleet, AddressLabel.WORK, "Tunis Fleet Services", "+216 23 444 444",
                "Zone Industrielle Charguia II", "Ariana", "Ariana", "2035", true);
        address(provider, AddressLabel.WORK, "Garage Central Tunis", "+216 24 555 555",
                "45 Rue de Marseille", "Tunis", "Tunis", "1001", true);

        log.info("Seeded {} users / {} addresses. Demo login: admin@mecanico.tn or driver@mecanico.tn / {}",
                users.count(), addresses.count(), DEMO_PASSWORD);
    }

    private User user(String email, String firstName, String lastName, String phone,
                      UserRole role, UserStatus status, String company, String bio, LocalDate birthDate) {
        User user = new User();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(DEMO_PASSWORD));
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setPhone(phone);
        user.setRole(role);
        user.setStatus(status);
        user.setCompanyName(company);
        user.setBio(bio);
        user.setDateOfBirth(birthDate);
        user.setEmailVerified(status == UserStatus.ACTIVE);
        return users.save(user);
    }

    private void address(User user, AddressLabel label, String fullName, String phone,
                         String street, String city, String governorate, String postalCode, boolean isDefault) {
        UserAddress address = new UserAddress();
        address.setUser(user);
        address.setLabel(label);
        address.setFullName(fullName);
        address.setPhone(phone);
        address.setStreet(street);
        address.setCity(city);
        address.setGovernorate(governorate);
        address.setPostalCode(postalCode);
        address.setCountry("Tunisia");
        address.setDefaultAddress(isDefault);
        addresses.save(address);
    }
}
