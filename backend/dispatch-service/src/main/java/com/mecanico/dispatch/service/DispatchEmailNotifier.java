package com.mecanico.dispatch.service;

import com.mecanico.dispatch.entity.ServiceRequest;
import org.springframework.stereotype.Service;

/**
 * Builds and sends the dispatch request confirmation email.
 * The recipient is the optional contactEmail stored on the service request.
 */
@Service
public class DispatchEmailNotifier {

    private final EmailService emailService;

    public DispatchEmailNotifier(EmailService emailService) {
        this.emailService = emailService;
    }

    public void requestCreated(ServiceRequest request) {
        emailService.send(
                request.getContactEmail(),
                "[Mecanico] Demande de depannage #" + request.getId() + " confirmee",
                """
                        Bonjour,

                        Votre demande de depannage a bien ete enregistree sur Mecanico Dispatch.

                        Reference : #%d
                        Type d'assistance : %s
                        Point de prise en charge : %s - %s
                        Destination : %s
                        Vehicule : %s
                        Description : %s
                        Statut : %s (recherche d'un depanneur disponible)

                        Vous serez notifie des que la prise en charge evolue.

                        - Mecanico Dispatch
                        """.formatted(
                        request.getId(),
                        request.getServiceType(),
                        request.getPickupLabel(),
                        request.getPickupAddress(),
                        request.getDestination() == null ? "Non precisee" : request.getDestination(),
                        request.getVehicle() == null ? "Non precise" : request.getVehicle(),
                        request.getDescription(),
                        request.getStatus()
                )
        );
    }
}
