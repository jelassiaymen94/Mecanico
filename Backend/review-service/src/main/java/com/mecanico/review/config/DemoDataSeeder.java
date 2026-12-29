package com.mecanico.review.config;

import com.mecanico.review.domain.CompletedRequest;
import com.mecanico.review.domain.Review;
import com.mecanico.review.domain.ReviewReply;
import com.mecanico.review.domain.ReviewSource;
import com.mecanico.review.domain.ReviewStatus;
import com.mecanico.review.repository.CompletedRequestRepository;
import com.mecanico.review.repository.ReviewReplyRepository;
import com.mecanico.review.repository.ReviewRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Demo dataset so the portal shows reviews before MS2/MS4 exist.
 * Never runs when SEED_DEMO_DATA=false.
 */
@Component
@ConditionalOnProperty(name = "mecanico.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DemoDataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    private static final List<String> COMMENTS = List.of(
            "Travail rapide et soigné, je recommande.",
            "Très professionnel, prix correct.",
            "Diagnostic précis, voiture prête le jour même.",
            "Bonne communication du début à la fin.",
            "Le remorquage est arrivé en moins de 30 minutes.",
            "Service correct mais l'attente était un peu longue.",
            "Facture conforme au devis, rien à signaler.",
            "Mécanicien à l'écoute, excellent suivi.",
            "Réparation efficace, merci pour le dépannage.",
            "Je recommande vivement ce garage.",
            "Prestation sérieuse et transparente.",
            "Rendez-vous respecté, travail de qualité."
    );

    private final CompletedRequestRepository completedRequestRepository;
    private final ReviewRepository reviewRepository;
    private final ReviewReplyRepository replyRepository;

    public DemoDataSeeder(CompletedRequestRepository completedRequestRepository,
                          ReviewRepository reviewRepository,
                          ReviewReplyRepository replyRepository) {
        this.completedRequestRepository = completedRequestRepository;
        this.reviewRepository = reviewRepository;
        this.replyRepository = replyRepository;
    }

    @Override
    public void run(String... args) {
        seedEntitlements();
        seedReviews();
    }

    private void seedEntitlements() {
        if (completedRequestRepository.count() > 0) {
            return;
        }
        for (int i = 1; i <= 6; i++) {
            completedRequestRepository.save(new CompletedRequest(
                    1000L + i,
                    (long) i,
                    (long) ((i % 4) + 1),
                    Instant.now().minus(Duration.ofDays(i + 2))));
        }
        // The 12 demo reviews below consume requests 2001..2012.
        for (int i = 0; i < 12; i++) {
            completedRequestRepository.save(new CompletedRequest(
                    2001L + i,
                    (long) ((i % 6) + 1),
                    (long) ((i % 6) + 1),
                    Instant.now().minus(Duration.ofDays(i + 2))));
        }
        log.info("Demo seed: 18 completed requests registered");
    }

    private void seedReviews() {
        if (reviewRepository.count() > 0) {
            return;
        }
        for (int i = 0; i < 12; i++) {
            long customerId = (i % 6) + 1L;
            long providerId = (i % 6) + 1L;
            Review review = new Review(
                    2001L + i,
                    customerId,
                    providerId,
                    3 + (i % 3),
                    COMMENTS.get(i),
                    i % 4 == 0 ? ReviewSource.PROVIDER : ReviewSource.CLIENT,
                    ReviewStatus.PUBLISHED);

            if (i == 8) {
                review.flag("Contenu inapproprié", 1L);
            } else if (i == 9) {
                review.remove(1L, "Avis contraire aux conditions d'utilisation");
            } else if (i == 10) {
                review = new Review(2011L, customerId, providerId, 2,
                        "Prestation non conforme au devis.", ReviewSource.CLIENT, ReviewStatus.PENDING);
            } else if (i == 11) {
                review = new Review(2012L, customerId, providerId, 1,
                        "Spam promotionnel.", ReviewSource.CLIENT, ReviewStatus.PENDING);
                review.moderate(ReviewStatus.REJECTED, "Spam", 1L);
            }
            Review saved = reviewRepository.save(review);
            completedRequestRepository.findByRequestId(saved.getRequestId()).ifPresent(completed -> {
                completed.markReviewed(saved.getId());
                completedRequestRepository.save(completed);
            });

            if (i < 3) {
                replyRepository.save(new ReviewReply(
                        saved.getId(),
                        providerId,
                        "Merci pour votre retour, au plaisir de vous revoir."));
            }
        }
        log.info("Demo seed: 12 reviews registered");
    }
}
