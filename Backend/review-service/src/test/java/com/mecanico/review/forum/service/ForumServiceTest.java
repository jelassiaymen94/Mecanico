package com.mecanico.review.forum.service;

import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.forum.domain.ForumCategory;
import com.mecanico.review.forum.domain.ForumPost;
import com.mecanico.review.forum.domain.ForumThread;
import com.mecanico.review.forum.domain.PostStatus;
import com.mecanico.review.forum.domain.ThreadStatus;
import com.mecanico.review.forum.dto.CreatePostRequest;
import com.mecanico.review.forum.dto.CreateThreadRequest;
import com.mecanico.review.forum.dto.PostResponse;
import com.mecanico.review.forum.dto.PostStatusRequest;
import com.mecanico.review.forum.dto.ThreadResponse;
import com.mecanico.review.forum.dto.ThreadStatusRequest;
import com.mecanico.review.forum.dto.UpdateThreadRequest;
import com.mecanico.review.forum.repository.ForumCategoryRepository;
import com.mecanico.review.forum.repository.ForumPostRepository;
import com.mecanico.review.forum.repository.ForumThreadRepository;
import com.mecanico.review.security.AuthUser;
import com.mecanico.review.security.CurrentUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ForumServiceTest {

    @Mock
    private ForumCategoryRepository categoryRepository;
    @Mock
    private ForumThreadRepository threadRepository;
    @Mock
    private ForumPostRepository postRepository;
    @Mock
    private MongoTemplate mongoTemplate;
    @Mock
    private CurrentUser currentUser;

    private ForumService forumService;

    @BeforeEach
    void setUp() {
        forumService = new ForumService(categoryRepository, threadRepository, postRepository,
                mongoTemplate, currentUser);
        when(threadRepository.save(any(ForumThread.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(postRepository.save(any(ForumPost.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createThreadUsesTheAuthenticatedAuthor() {
        signedIn(3L, "DRIVER", "Yassine");
        when(categoryRepository.findById("c1"))
                .thenReturn(Optional.of(new ForumCategory("general", "Général", "desc", 1)));

        ThreadResponse response = forumService.createThread(
                new CreateThreadRequest("c1", "  Mon premier sujet  ", "  Bonjour à tous  "));

        assertThat(response.status()).isEqualTo(ThreadStatus.OPEN);
        assertThat(response.authorId()).isEqualTo(3L);
        assertThat(response.authorName()).isEqualTo("Yassine");
        assertThat(response.title()).isEqualTo("Mon premier sujet");
        assertThat(response.body()).isEqualTo("Bonjour à tous");
        verify(threadRepository).save(any(ForumThread.class));
    }

    @Test
    void createThreadRejectsUnknownCategory() {
        signedIn(3L, "DRIVER", "Yassine");
        when(categoryRepository.findById("missing")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> forumService.createThread(
                new CreateThreadRequest("missing", "Titre", "Un message assez long")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Category not found");
        verify(threadRepository, never()).save(any());
    }

    @Test
    void hiddenThreadIsNotFoundForRegularUsers() {
        signedIn(3L, "DRIVER", "Yassine");
        when(currentUser.isAdmin()).thenReturn(false);
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.HIDDEN)));

        assertThatThrownBy(() -> forumService.getThread("t1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Thread not found");
    }

    @Test
    void hiddenThreadIsVisibleToAdministrators() {
        signedIn(1L, "ADMIN", "Amine");
        when(currentUser.isAdmin()).thenReturn(true);
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.HIDDEN)));

        ThreadResponse response = forumService.getThread("t1");

        assertThat(response.status()).isEqualTo(ThreadStatus.HIDDEN);
    }

    @Test
    void lockedThreadRejectsNewReplies() {
        signedIn(3L, "DRIVER", "Yassine");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.LOCKED)));

        assertThatThrownBy(() -> forumService.createPost("t1", new CreatePostRequest("Une réponse")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("locked");
        verify(postRepository, never()).save(any());
    }

    @Test
    void hiddenThreadRejectsRepliesFromRegularUsersAsNotFound() {
        signedIn(3L, "DRIVER", "Yassine");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.HIDDEN)));

        assertThatThrownBy(() -> forumService.createPost("t1", new CreatePostRequest("Une réponse")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Thread not found");
        verify(postRepository, never()).save(any());
    }

    @Test
    void creatingReplyIncrementsThreadActivity() {
        signedIn(4L, "DRIVER", "Sami");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.OPEN)));

        PostResponse response = forumService.createPost("t1", new CreatePostRequest("  Merci !  "));

        assertThat(response.body()).isEqualTo("Merci !");
        assertThat(response.authorId()).isEqualTo(4L);
        verify(mongoTemplate).updateFirst(any(), any(), eq(ForumThread.class));
    }

    @Test
    void onlyTheAuthorOrAnAdminCanEditAThread() {
        signedIn(4L, "DRIVER", "Sami");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.OPEN)));

        assertThatThrownBy(() -> forumService.updateThread("t1",
                new UpdateThreadRequest("Nouveau titre", "Nouveau contenu")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only the author or an administrator");
    }

    @Test
    void deletingAThreadIsASoftDelete() {
        signedIn(3L, "DRIVER", "Yassine");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.OPEN)));

        ThreadResponse response = forumService.deleteThread("t1");

        assertThat(response.status()).isEqualTo(ThreadStatus.DELETED);
    }

    @Test
    void aHiddenReplyCannotBeDeletedByItsAuthor() {
        signedIn(4L, "DRIVER", "Sami");
        when(currentUser.isAdmin()).thenReturn(false);
        when(postRepository.findById("p1"))
                .thenReturn(Optional.of(post(4L, PostStatus.HIDDEN)));

        assertThatThrownBy(() -> forumService.deletePost("p1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("only be deleted by an administrator");
    }

    @Test
    void deletingAVisibleReplyDecrementsTheCounter() {
        signedIn(4L, "DRIVER", "Sami");
        when(postRepository.findById("p1"))
                .thenReturn(Optional.of(post(4L, PostStatus.VISIBLE)));

        PostResponse response = forumService.deletePost("p1");

        assertThat(response.status()).isEqualTo(PostStatus.DELETED);
        verify(mongoTemplate).updateFirst(any(), any(), eq(ForumThread.class));
    }

    @Test
    void adminListingRequiresAdministrator() {
        signedIn(3L, "DRIVER", "Yassine");

        assertThatThrownBy(() -> forumService.listForAdmin(null, null, PageRequest.of(0, 10)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Administrator role required");
    }

    @Test
    void moderationRequiresAdministrator() {
        signedIn(3L, "DRIVER", "Yassine");

        assertThatThrownBy(() -> forumService.moderateThread("t1",
                new ThreadStatusRequest(ThreadStatus.LOCKED)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Administrator role required");
    }

    @Test
    void moderationRejectsInvalidThreadTransition() {
        signedIn(1L, "ADMIN", "Amine");
        when(threadRepository.findById("t1"))
                .thenReturn(Optional.of(thread(3L, ThreadStatus.OPEN)));

        assertThatThrownBy(() -> forumService.moderateThread("t1",
                new ThreadStatusRequest(ThreadStatus.OPEN)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Invalid thread status transition");
    }

    @Test
    void restoringAHiddenReplyIncrementsTheCounter() {
        signedIn(1L, "ADMIN", "Amine");
        when(postRepository.findById("p1"))
                .thenReturn(Optional.of(post(4L, PostStatus.HIDDEN)));

        PostResponse response = forumService.moderatePost("p1",
                new PostStatusRequest(PostStatus.VISIBLE));

        assertThat(response.status()).isEqualTo(PostStatus.VISIBLE);
        verify(mongoTemplate).updateFirst(any(), any(), eq(ForumThread.class));
    }

    @Test
    void publicListOnlyUsesVisibleStatuses() {
        Pageable pageable = PageRequest.of(0, 10);
        Page<ForumThread> page = new PageImpl<>(List.of(thread(3L, ThreadStatus.OPEN)));
        when(threadRepository.findByStatusIn(Set.of(ThreadStatus.OPEN, ThreadStatus.LOCKED), pageable))
                .thenReturn(page);
        when(categoryRepository.findAll()).thenReturn(List.of());

        PageResponse<ThreadResponse> response = forumService.listThreads(null, pageable);

        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.content().get(0).categoryName()).isEqualTo("Général");
    }

    private void signedIn(Long id, String role, String name) {
        when(currentUser.require()).thenReturn(new AuthUser(id, "user" + id + "@test.tn", role, name));
        when(currentUser.isAdmin()).thenReturn("ADMIN".equals(role));
    }

    private ForumThread thread(Long authorId, ThreadStatus status) {
        ForumThread thread = new ForumThread("c1", authorId, "User " + authorId, "Titre", "Contenu");
        thread.changeStatus(status);
        return thread;
    }

    private ForumPost post(Long authorId, PostStatus status) {
        ForumPost post = new ForumPost("t1", authorId, "User " + authorId, "Réponse");
        post.changeStatus(status);
        return post;
    }
}
