package com.mecanico.provider.config;

import com.mecanico.provider.entity.AvailabilitySlot;
import com.mecanico.provider.entity.Provider;
import com.mecanico.provider.entity.ServiceOffering;
import com.mecanico.provider.enums.ProviderStatus;
import com.mecanico.provider.enums.ProviderType;
import com.mecanico.provider.enums.ServiceType;
import com.mecanico.provider.repository.ProviderRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final String DEMO_FUEL_USER_ID = "user-fuel-04";
    private final ProviderRepository providerRepository;

    public DataInitializer(ProviderRepository providerRepository) {
        this.providerRepository = providerRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (providerRepository.count() > 0) {
            providerRepository.findByUserId(DEMO_FUEL_USER_ID).ifPresent(this::ensureDemoFuelOffer);
            ensureSousseTowingProvider();
            return; // Base data already exists
        }

        // 1. Garage Mécanicien
        Provider p1 = new Provider();
        p1.setUserId("user-mech-01");
        p1.setName("AutoFix Mécanique Rapide");
        p1.setType(ProviderType.MECHANIC);
        p1.setDescription("Atelier de mécanique générale, vidange rapide, freins et diagnostic valise multimarque.");
        p1.setPhone("+216 20 123 456");
        p1.setEmail("contact@autofix.tn");
        p1.setAddress("24 avenue Habib Bourguiba");
        p1.setCity("Tunis");
        p1.setLatitude(36.8065);
        p1.setLongitude(10.1815);
        p1.setStatus(ProviderStatus.ACTIVE);
        p1.setAvailable(true);
        p1.setPrice(new BigDecimal("120.000"));
        p1.setRatingAvg(4.8);
        p1.setRatingCount(42);

        p1.addService(new ServiceOffering(ServiceType.OIL_CHANGE, new BigDecimal("150.00"), BigDecimal.ZERO, 35));
        p1.addService(new ServiceOffering(ServiceType.TIRE_REPAIR, new BigDecimal("80.00"), BigDecimal.ZERO, 20));
        p1.addService(new ServiceOffering(ServiceType.BATTERY_JUMP, new BigDecimal("120.00"), new BigDecimal("5.00"), 25));

        for (int day = 1; day <= 6; day++) {
            p1.addAvailabilitySlot(new AvailabilitySlot(day, LocalTime.of(8, 30), LocalTime.of(19, 0), false));
        }

        // 2. Service Remorquage 24/7
        Provider p2 = new Provider();
        p2.setUserId("user-tow-02");
        p2.setName("SOS Dépannage & Remorquage 24/7");
        p2.setType(ProviderType.TOWING);
        p2.setDescription("Flotte de dépanneuses modernes disponible 24h/24 pour tout type de véhicule en panne ou accidenté.");
        p2.setPhone("+216 22 987 654");
        p2.setEmail("sos.remorquage@mecanico.tn");
        p2.setAddress("Autoroute Tunis-La Marsa, km 8");
        p2.setCity("La Marsa");
        p2.setLatitude(36.8787);
        p2.setLongitude(10.3263);
        p2.setStatus(ProviderStatus.ACTIVE);
        p2.setAvailable(true);
        p2.setPrice(new BigDecimal("180.000"));
        p2.setRatingAvg(4.9);
        p2.setRatingCount(89);

        p2.addService(new ServiceOffering(ServiceType.TOWING_LOCAL, new BigDecimal("250.00"), new BigDecimal("15.00"), 40));
        p2.addService(new ServiceOffering(ServiceType.TOWING_LONG, new BigDecimal("500.00"), new BigDecimal("12.00"), 90));
        p2.addService(new ServiceOffering(ServiceType.BATTERY_JUMP, new BigDecimal("150.00"), new BigDecimal("10.00"), 20));

        for (int day = 1; day <= 7; day++) {
            p2.addAvailabilitySlot(new AvailabilitySlot(day, null, null, true));
        }

        // 3. Recharge VE
        Provider p3 = new Provider();
        p3.setUserId("user-ev-03");
        p3.setName("VoltHub Recharge Électrique");
        p3.setType(ProviderType.EV_CHARGING);
        p3.setDescription("Bornes de recharge ultra-rapides CCS2 et Type 2 jusqu'à 150kW avec espace café détente.");
        p3.setPhone("+216 50 445 566");
        p3.setEmail("contact@volthub.tn");
        p3.setAddress("Tunisia Mall, Avenue Mohamed 5");
        p3.setCity("L'Ariana");
        p3.setLatitude(36.8619);
        p3.setLongitude(10.1963);
        p3.setStatus(ProviderStatus.ACTIVE);
        p3.setAvailable(true);
        p3.setPrice(new BigDecimal("45.000"));
        p3.setRatingAvg(4.7);
        p3.setRatingCount(34);

        p3.addService(new ServiceOffering(ServiceType.EV_CHARGE_FAST, new BigDecimal("120.00"), BigDecimal.ZERO, 30));
        p3.addService(new ServiceOffering(ServiceType.EV_CHARGE_SLOW, new BigDecimal("60.00"), BigDecimal.ZERO, 90));

        for (int day = 1; day <= 7; day++) {
            p3.addAvailabilitySlot(new AvailabilitySlot(day, null, null, true));
        }

        // 4. Livraison Carburant Express
        Provider p4 = new Provider();
        p4.setUserId(DEMO_FUEL_USER_ID);
        p4.setName("CarbuMobile Express");
        p4.setType(ProviderType.FUEL);
        p4.setDescription("Livraison d'urgence de carburant (Sans Plomb & Diesel) directement à votre emplacement.");
        p4.setPhone("+216 26 112 233");
        p4.setEmail("assistance@carbumobile.tn");
        p4.setAddress("Rue du Lac, Les Berges du Lac");
        p4.setCity("Tunis");
        p4.setLatitude(36.8383);
        p4.setLongitude(10.2371);
        p4.setStatus(ProviderStatus.ACTIVE);
        p4.setAvailable(true);
        p4.setPrice(new BigDecimal("80.000"));
        p4.setRatingAvg(4.6);
        p4.setRatingCount(28);

        p4.addService(new ServiceOffering(ServiceType.BATTERY_JUMP, new BigDecimal("100.00"), new BigDecimal("8.00"), 25));
        ensureDemoFuelOffer(p4);

        for (int day = 1; day <= 7; day++) {
            p4.addAvailabilitySlot(new AvailabilitySlot(day, LocalTime.of(6, 0), LocalTime.of(23, 0), false));
        }

        // 5. Parking Sécurisé
        Provider p5 = new Provider();
        p5.setUserId("user-park-05");
        p5.setName("Central Park Auto Sécurisé");
        p5.setType(ProviderType.PARKING);
        p5.setDescription("Parking souterrain vidéo-surveillé 24/7, gardiennage et bornes de recharge disponibles.");
        p5.setPhone("+216 71 778 899");
        p5.setEmail("info@centralparkauto.tn");
        p5.setAddress("Place Pasteur");
        p5.setCity("Tunis");
        p5.setLatitude(36.8448);
        p5.setLongitude(10.1895);
        p5.setStatus(ProviderStatus.ACTIVE);
        p5.setAvailable(true);
        p5.setPrice(new BigDecimal("12.000"));
        p5.setRatingAvg(4.5);
        p5.setRatingCount(57);

        for (int day = 1; day <= 7; day++) {
            p5.addAvailabilitySlot(new AvailabilitySlot(day, null, null, true));
        }

        providerRepository.saveAll(List.of(p1, p2, p3, p4, p5));
        ensureSousseTowingProvider();
        System.out.println(">>> [Provider Service] Initialized 5 sample providers successfully.");
    }

    private void ensureDemoFuelOffer(Provider provider) {
        if (provider.getServices().stream().noneMatch(offer -> offer.getServiceType() == ServiceType.FUEL_DELIVERY)) {
            provider.addService(new ServiceOffering(ServiceType.FUEL_DELIVERY, new BigDecimal("80.00"), BigDecimal.ZERO, 25));
        }
    }

    private void ensureSousseTowingProvider() {
        if (providerRepository.findByUserId("user-tow-sousse-06").isPresent()) return;

        Provider provider = new Provider();
        provider.setUserId("user-tow-sousse-06");
        provider.setName("Sousse Dépannage Express");
        provider.setType(ProviderType.TOWING);
        provider.setDescription("Remorquage rapide à Sousse et dans le Sahel, disponible 24h/24 pour pannes et accidents.");
        provider.setPhone("+216 73 220 440");
        provider.setEmail("contact@sousse-depannage.tn");
        provider.setAddress("Route de Tunis, Sousse");
        provider.setCity("Sousse");
        provider.setLatitude(35.8256);
        provider.setLongitude(10.63699);
        provider.setStatus(ProviderStatus.ACTIVE);
        provider.setAvailable(true);
        provider.setPrice(new BigDecimal("150.000"));
        provider.setRatingAvg(4.7);
        provider.setRatingCount(18);
        provider.addService(new ServiceOffering(ServiceType.TOWING_LOCAL, new BigDecimal("150.00"), new BigDecimal("10.00"), 35));
        provider.addService(new ServiceOffering(ServiceType.TOWING_LONG, new BigDecimal("280.00"), new BigDecimal("8.00"), 75));
        provider.addService(new ServiceOffering(ServiceType.BATTERY_JUMP, new BigDecimal("90.00"), new BigDecimal("5.00"), 20));
        for (int day = 1; day <= 7; day++) {
            provider.addAvailabilitySlot(new AvailabilitySlot(day, null, null, true));
        }
        providerRepository.save(provider);
        System.out.println(">>> [Provider Service] Added Sousse towing provider.");
    }
}
