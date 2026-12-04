package com.mecanico.review.forum.config;

import com.mecanico.review.forum.domain.ForumCategory;
import com.mecanico.review.forum.domain.ForumPost;
import com.mecanico.review.forum.domain.ForumThread;
import com.mecanico.review.forum.domain.PostStatus;
import com.mecanico.review.forum.domain.ThreadStatus;
import com.mecanico.review.forum.repository.ForumCategoryRepository;
import com.mecanico.review.forum.repository.ForumPostRepository;
import com.mecanico.review.forum.repository.ForumThreadRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Demo forum content so the portal has categories, open/locked/hidden threads and replies.
 * Never runs when SEED_DEMO_DATA=false.
 */
@Component
@ConditionalOnProperty(name = "mecanico.seed.enabled", havingValue = "true", matchIfMissing = true)
public class ForumDemoSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ForumDemoSeeder.class);

    private final ForumCategoryRepository categoryRepository;
    private final ForumThreadRepository threadRepository;
    private final ForumPostRepository postRepository;
    private final MongoTemplate mongoTemplate;

    public ForumDemoSeeder(ForumCategoryRepository categoryRepository,
                           ForumThreadRepository threadRepository,
                           ForumPostRepository postRepository,
                           MongoTemplate mongoTemplate) {
        this.categoryRepository = categoryRepository;
        this.threadRepository = threadRepository;
        this.postRepository = postRepository;
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public void run(String... args) {
        List<ForumCategory> categories = seedCategories();
        if (threadRepository.count() > 0) {
            return;
        }
        ForumCategory general = categories.get(0);
        ForumCategory maintenance = categories.get(1);
        ForumCategory breakdowns = categories.get(2);
        ForumCategory tips = categories.get(3);

        ForumThread welcome = threadRepository.save(new ForumThread(
                general.getId(), 3L, "Yassine Trabelsi",
                "Bienvenue sur le forum Mecanico",
                "Présentez-vous et partagez vos questions autour de l'entretien, des pannes "
                        + "et des bons plans automobiles. Merci de rester courtois et de ne pas "
                        + "publier de données personnelles."));

        ForumThread brakes = threadRepository.save(new ForumThread(
                maintenance.getId(), 4L, "Sami Bouazizi",
                "Quand faut-il changer les plaquettes de frein ?",
                "Ma Clio a 62 000 km et les freins commencent à siffler. Faut-il attendre le "
                        + "témoin d'usure ou changer les plaquettes dès les premiers bruits ?"));

        ForumThread engineLight = threadRepository.save(new ForumThread(
                breakdowns.getId(), 3L, "Yassine Trabelsi",
                "Voyant moteur allumé après un plein",
                "Le voyant moteur s'est allumé juste après avoir fait le plein. Le moteur ne "
                        + "broute pas et la voiture roule normalement. Une idée de la cause ?"));
        engineLight.changeStatus(ThreadStatus.LOCKED);
        engineLight = threadRepository.save(engineLight);

        ForumThread summer = threadRepository.save(new ForumThread(
                tips.getId(), 2L, "Nizar Gharbi",
                "Préparer sa voiture pour l'été",
                "Quels contrôles faites-vous avant les grandes chaleurs ? Je pense à la "
                        + "climatisation, aux pneus et au liquide de refroidissement."));
        summer.changeStatus(ThreadStatus.HIDDEN);
        summer = threadRepository.save(summer);

        ForumThread scanner = threadRepository.save(new ForumThread(
                maintenance.getId(), 5L, "Karim Jaziri",
                "Quel outil pour lire les codes défaut ?",
                "Je cherche un lecteur OBD fiable pour un usage personnel. Avez-vous des "
                        + "retours sur les modèles Bluetooth à moins de 100 dinars ?"));

        seedPosts(welcome, brakes, engineLight, summer, scanner);
        refreshActivity(welcome.getId(), 0);
        refreshActivity(brakes.getId(), 1);
        refreshActivity(engineLight.getId(), 2);
        refreshActivity(summer.getId(), 3);
        refreshActivity(scanner.getId(), 4);

        log.info("Demo seed: 4 forum categories, 5 threads and 15 replies registered");
    }

    private List<ForumCategory> seedCategories() {
        if (categoryRepository.count() > 0) {
            return categoryRepository.findAllByOrderByPositionAsc();
        }
        return List.of(
                categoryRepository.save(new ForumCategory("general", "Général",
                        "Discussions libres autour de l'automobile et de la plateforme.", 1)),
                categoryRepository.save(new ForumCategory("entretien", "Entretien & réparations",
                        "Vidanges, freins, révisions et interventions courantes.", 2)),
                categoryRepository.save(new ForumCategory("pannes", "Pannes & dépannage",
                        "Diagnostics, symptômes et solutions pour les pannes du quotidien.", 3)),
                categoryRepository.save(new ForumCategory("conseils", "Conseils & bons plans",
                        "Astuces, accessoires et retours d'expérience.", 4))
        );
    }

    private void seedPosts(ForumThread welcome, ForumThread brakes, ForumThread engineLight,
                           ForumThread summer, ForumThread scanner) {
        postRepository.save(new ForumPost(welcome.getId(), 4L, "Sami Bouazizi",
                "Bienvenue à tous ! Content de retrouver un espace d'entraide aussi clair."));
        postRepository.save(new ForumPost(welcome.getId(), 5L, "Karim Jaziri",
                "Bonjour, je suis mécanicien indépendant et je viendrai partager quelques "
                        + "retours d'atelier."));
        postRepository.save(new ForumPost(welcome.getId(), 2L, "Nizar Gharbi",
                "Très bonne initiative. Pensez à préciser le modèle et l'année du véhicule "
                        + "pour obtenir des réponses plus précises."));

        postRepository.save(new ForumPost(brakes.getId(), 3L, "Yassine Trabelsi",
                "Le sifflement à froid peut venir d'un simple dépôt de rouille. Si le bruit "
                        + "persiste à chaud, un contrôle s'impose."));
        postRepository.save(new ForumPost(brakes.getId(), 5L, "Karim Jaziri",
                "À 62 000 km, mesurez l'épaisseur des plaquettes. En dessous de 3 mm, il faut "
                        + "les remplacer sans attendre."));
        postRepository.save(new ForumPost(brakes.getId(), 4L, "Sami Bouazizi",
                "Merci pour vos réponses, je vais faire contrôler l'ensemble du système."));

        postRepository.save(new ForumPost(engineLight.getId(), 5L, "Karim Jaziri",
                "Commencez par lire les codes défaut. Un serrage incomplet du bouchon de "
                        + "réservoir peut aussi allumer le voyant."));
        postRepository.save(new ForumPost(engineLight.getId(), 4L, "Sami Bouazizi",
                "Même expérience après un plein : c'était le bouchon mal refermé."));

        postRepository.save(new ForumPost(summer.getId(), 3L, "Yassine Trabelsi",
                "Je vérifie la pression des pneus à froid et je fais contrôler la batterie "
                        + "avant les fortes chaleurs."));
        postRepository.save(new ForumPost(summer.getId(), 5L, "Karim Jaziri",
                "Pensez aussi au liquide de refroidissement et au filtre d'habitacle."));

        postRepository.save(new ForumPost(scanner.getId(), 3L, "Yassine Trabelsi",
                "J'utilise un lecteur Bluetooth simple, suffisant pour lire et effacer les "
                        + "codes sur ma voiture."));
        postRepository.save(new ForumPost(scanner.getId(), 4L, "Sami Bouazizi",
                "Vérifiez la compatibilité avec le protocole de votre véhicule avant d'acheter."));
        postRepository.save(new ForumPost(scanner.getId(), 2L, "Nizar Gharbi",
                "Pour un usage régulier, un modèle filaire est souvent plus stable."));
        ForumPost hidden = postRepository.save(new ForumPost(scanner.getId(), 4L, "Sami Bouazizi",
                "Lien promotionnel supprimé par la modération."));
        hidden.changeStatus(PostStatus.HIDDEN);
        postRepository.save(hidden);
        postRepository.save(new ForumPost(scanner.getId(), 5L, "Karim Jaziri",
                "Merci pour vos retours, je vais comparer les modèles cités."));
    }

    private void refreshActivity(String threadId, int hoursAgo) {
        long visibleReplies = postRepository.countByThreadIdAndStatus(threadId, PostStatus.VISIBLE);
        Instant activity = Instant.now().minus(Duration.ofHours(hoursAgo));
        Update update = new Update()
                .set("replyCount", visibleReplies)
                .set("lastActivityAt", activity)
                .set("updatedAt", activity);
        mongoTemplate.updateFirst(Query.query(Criteria.where("_id").is(threadId)), update, ForumThread.class);
    }
}
