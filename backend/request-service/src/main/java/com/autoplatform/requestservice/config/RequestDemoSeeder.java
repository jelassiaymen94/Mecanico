package com.autoplatform.requestservice.config;

import com.autoplatform.requestservice.entity.RequestCategory;
import com.autoplatform.requestservice.entity.RequestPriority;
import com.autoplatform.requestservice.entity.RequestStatus;
import com.autoplatform.requestservice.entity.RequestStatusHistory;
import com.autoplatform.requestservice.entity.ServiceRequest;
import com.autoplatform.requestservice.repository.ServiceRequestRepository;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;

@Configuration
public class RequestDemoSeeder {

    @Bean
    CommandLineRunner seedRequests(ServiceRequestRepository repository, JdbcTemplate jdbcTemplate) {
        return args -> {
            jdbcTemplate.update("UPDATE service_requests SET status = CASE WHEN provider_id IS NULL THEN 'CREATED' ELSE 'ASSIGNED' END WHERE CAST(status AS VARCHAR) = 'MATCHING'");
            jdbcTemplate.update("UPDATE request_status_history SET old_status = 'CREATED' WHERE CAST(old_status AS VARCHAR) = 'MATCHING'");
            jdbcTemplate.update("UPDATE request_status_history SET new_status = 'CREATED' WHERE CAST(new_status AS VARCHAR) = 'MATCHING'");
            if (repository.count() > 0) {
                return;
            }

            ServiceRequest r1 = createRequest(
                    "driver@mecanico.tn",
                    1L,
                    1L,
                    "Remplacement plaquettes et disques avant",
                    "Bruit métallique au freinage sur Golf 7 TDI, intervention souhaitée cette semaine.",
                    RequestCategory.REPAIR,
                    RequestStatus.IN_PROGRESS,
                    RequestPriority.URGENT,
                    "Tunis",
                    "Rue du Lac Constance, Les Berges du Lac",
                    "Atelier AutoFix Lac",
                    LocalDateTime.now().minusHours(4));

            ServiceRequest r2 = createRequest(
                    "fleet@mecanico.tn",
                    2L,
                    2L,
                    "Vidange complète 10 000 km + filtre à particules",
                    "Entretien périodique utilitaire flotte commerciale.",
                    RequestCategory.REPAIR,
                    RequestStatus.ASSIGNED,
                    RequestPriority.NORMAL,
                    "La Marsa",
                    "Avenue Habib Bourguiba, La Marsa",
                    "SOS Dépannage & Garage",
                    LocalDateTime.now().minusHours(8));

            ServiceRequest r3 = createRequest(
                    "driver2@mecanico.tn",
                    3L,
                    null,
                    "Kit embrayage Valeo Peugeot 208 1.6 HDi",
                    "Recherche pièce OEM neuve disponible sur Grand Tunis.",
                    RequestCategory.SPARE_PART,
                    RequestStatus.CREATED,
                    RequestPriority.NORMAL,
                    "L'Ariana",
                    "Avenue Mohamed V, Ariana",
                    null,
                    LocalDateTime.now().minusDays(1));

            ServiceRequest r4 = createRequest(
                    "driver@mecanico.tn",
                    1L,
                    null,
                    "Location valise diagnostic OBD-II multimarque",
                    "Besoin pour lecture codes défaut injection pendant 24h.",
                    RequestCategory.TOOL_RENTAL,
                    RequestStatus.CREATED,
                    RequestPriority.LOW,
                    "Sfax",
                    "Route de Tunis km 3, Sfax",
                    null,
                    LocalDateTime.now().minusDays(2));

            ServiceRequest r5 = createRequest(
                    "fleet@mecanico.tn",
                    4L,
                    1L,
                    "Remplacement batterie AGM 12V 70Ah",
                    "Démarrage impossible le matin, remplacement effectué sur site.",
                    RequestCategory.REPAIR,
                    RequestStatus.COMPLETED,
                    RequestPriority.URGENT,
                    "Sousse",
                    "Boulevard 14 Janvier, Sousse",
                    "AutoFix Mécanique",
                    LocalDateTime.now().minusDays(3));

            repository.saveAll(List.of(r1, r2, r3, r4, r5));
        };
    }

    private ServiceRequest createRequest(
            String customerId,
            Long vehicleId,
            Long providerId,
            String title,
            String description,
            RequestCategory category,
            RequestStatus status,
            RequestPriority priority,
            String city,
            String address,
            String changedBy,
            LocalDateTime baseTime) {
        ServiceRequest req = new ServiceRequest();
        req.setCustomerId(customerId);
        req.setVehicleId(vehicleId);
        req.setProviderId(providerId);
        req.setTitle(title);
        req.setDescription(description);
        req.setCategory(category);
        req.setStatus(status);
        req.setPriority(priority);
        req.setCity(city);
        req.setAddress(address);

        RequestStatusHistory created = new RequestStatusHistory();
        created.setOldStatus(null);
        created.setNewStatus(RequestStatus.CREATED);
        created.setChangedBy(customerId);
        created.setChangedAt(baseTime);
        created.setComment("Demande créée par le conducteur");
        req.addHistory(created);

        if (status != RequestStatus.CREATED) {
            RequestStatusHistory next = new RequestStatusHistory();
            next.setOldStatus(RequestStatus.CREATED);
            next.setNewStatus(status);
            next.setChangedBy(changedBy != null ? changedBy : "Mecanico Dispatch");
            next.setChangedAt(baseTime.plusHours(1));
            next.setComment("Statut mis à jour : " + status.name());
            req.addHistory(next);
        }
        return req;
    }
}
