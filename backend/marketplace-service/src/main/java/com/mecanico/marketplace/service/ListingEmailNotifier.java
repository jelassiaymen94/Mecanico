package com.mecanico.marketplace.service;

import com.mecanico.marketplace.entity.Listing;
import org.springframework.stereotype.Service;

/**
 * Builds and sends the listing confirmation emails (create / update / delete).
 * The recipient is the optional contactEmail stored on the listing.
 */
@Service
public class ListingEmailNotifier {

    private final EmailService emailService;

    public ListingEmailNotifier(EmailService emailService) {
        this.emailService = emailService;
    }

    public void listingCreated(Listing listing) {
        emailService.send(
                listing.getContactEmail(),
                "[Mecanico] Annonce publiee #" + listing.getId() + " : " + listing.getTitle(),
                """
                        Bonjour,

                        Votre annonce a bien ete enregistree sur Mecanico Marketplace.

                        Reference : #%d
                        Titre : %s
                        Categorie : %s
                        Ville : %s
                        Prix unitaire : %s TND
                        Quantite : %d
                        Statut : %s (en attente de verification)

                        Vous recevrez un email lorsque cette annonce sera modifiee ou supprimee.

                        - Mecanico Marketplace
                        """.formatted(
                        listing.getId(),
                        listing.getTitle(),
                        listing.getCategory(),
                        listing.getCity(),
                        listing.getPrice().toPlainString(),
                        listing.getQuantity(),
                        listing.getStatus()
                )
        );
    }

    public void listingUpdated(Listing listing) {
        emailService.send(
                listing.getContactEmail(),
                "[Mecanico] Annonce modifiee #" + listing.getId() + " : " + listing.getTitle(),
                """
                        Bonjour,

                        Votre annonce a bien ete mise a jour sur Mecanico Marketplace.

                        Reference : #%d
                        Titre : %s
                        Categorie : %s
                        Ville : %s
                        Prix unitaire : %s TND
                        Quantite : %d
                        Statut : %s

                        - Mecanico Marketplace
                        """.formatted(
                        listing.getId(),
                        listing.getTitle(),
                        listing.getCategory(),
                        listing.getCity(),
                        listing.getPrice().toPlainString(),
                        listing.getQuantity(),
                        listing.getStatus()
                )
        );
    }

    public void listingDeleted(Listing listing) {
        emailService.send(
                listing.getContactEmail(),
                "[Mecanico] Annonce supprimee #" + listing.getId() + " : " + listing.getTitle(),
                """
                        Bonjour,

                        Votre annonce a bien ete supprimee de Mecanico Marketplace.

                        Reference : #%d
                        Titre : %s

                        - Mecanico Marketplace
                        """.formatted(listing.getId(), listing.getTitle())
        );
    }
}
