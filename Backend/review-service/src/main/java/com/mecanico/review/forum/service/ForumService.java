package com.mecanico.review.forum.service;

import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.exception.ApiException;
import com.mecanico.review.forum.domain.ForumCategory;
import com.mecanico.review.forum.domain.ForumPost;
import com.mecanico.review.forum.domain.ForumThread;
import com.mecanico.review.forum.domain.PostStatus;
import com.mecanico.review.forum.domain.ThreadStatus;
import com.mecanico.review.forum.dto.CategoryResponse;
import com.mecanico.review.forum.dto.CreatePostRequest;
import com.mecanico.review.forum.dto.CreateThreadRequest;
import com.mecanico.review.forum.dto.PostResponse;
import com.mecanico.review.forum.dto.PostStatusRequest;
import com.mecanico.review.forum.dto.ThreadResponse;
import com.mecanico.review.forum.dto.ThreadStatusRequest;
import com.mecanico.review.forum.dto.UpdatePostRequest;
import com.mecanico.review.forum.dto.UpdateThreadRequest;
import com.mecanico.review.forum.repository.ForumCategoryRepository;
import com.mecanico.review.forum.repository.ForumPostRepository;
import com.mecanico.review.forum.repository.ForumThreadRepository;
import com.mecanico.review.security.AuthUser;
import com.mecanico.review.security.CurrentUser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ForumService {

    private static final Set<ThreadStatus> VISIBLE_STATUSES = Set.of(ThreadStatus.OPEN, ThreadStatus.LOCKED);

    private final ForumCategoryRepository categoryRepository;
    private final ForumThreadRepository threadRepository;
    private final ForumPostRepository postRepository;
    private final MongoTemplate mongoTemplate;
    private final CurrentUser currentUser;

    public ForumService(ForumCategoryRepository categoryRepository,
                        ForumThreadRepository threadRepository,
                        ForumPostRepository postRepository,
                        MongoTemplate mongoTemplate,
                        CurrentUser currentUser) {
        this.categoryRepository = categoryRepository;
        this.threadRepository = threadRepository;
        this.postRepository = postRepository;
        this.mongoTemplate = mongoTemplate;
        this.currentUser = currentUser;
    }

    public List<CategoryResponse> categories() {
        return categoryRepository.findAllByOrderByPositionAsc().stream()
                .map(CategoryResponse::from)
                .toList();
    }

    public PageResponse<ThreadResponse> listThreads(String categoryId, Pageable pageable) {
        Page<ForumThread> page = (categoryId == null || categoryId.isBlank())
                ? threadRepository.findByStatusIn(VISIBLE_STATUSES, pageable)
                : threadRepository.findByCategoryIdAndStatusIn(categoryId, VISIBLE_STATUSES, pageable);
        return threadPage(page);
    }

    public PageResponse<ThreadResponse> listForAdmin(ThreadStatus status, String categoryId, Pageable pageable) {
        requireAdmin();
        Page<ForumThread> page;
        if (status != null && categoryId != null && !categoryId.isBlank()) {
            page = threadRepository.findByCategoryIdAndStatus(categoryId, status, pageable);
        } else if (status != null) {
            page = threadRepository.findByStatus(status, pageable);
        } else if (categoryId != null && !categoryId.isBlank()) {
            page = threadRepository.findByCategoryId(categoryId, pageable);
        } else {
            page = threadRepository.findAll(pageable);
        }
        return threadPage(page);
    }

    public ThreadResponse getThread(String id) {
        ForumThread thread = requireThread(id);
        if (!thread.getStatus().isVisible() && !currentUser.isAdmin()) {
            throw ApiException.notFound("Thread not found");
        }
        return toResponse(thread);
    }

    public ThreadResponse createThread(CreateThreadRequest request) {
        AuthUser user = currentUser.require();
        ForumCategory category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> ApiException.notFound("Category not found"));
        ForumThread thread = new ForumThread(
                category.getId(),
                user.id(),
                user.fullName(),
                request.title().trim(),
                request.body().trim());
        return toResponse(threadRepository.save(thread));
    }

    public ThreadResponse updateThread(String id, UpdateThreadRequest request) {
        ForumThread thread = requireEditableThread(id);
        AuthUser user = currentUser.require();
        if (!isAdmin(user) && !thread.getAuthorId().equals(user.id())) {
            throw ApiException.forbidden("Only the author or an administrator can edit this thread");
        }
        if (!isAdmin(user) && !thread.getStatus().isVisible()) {
            throw ApiException.forbidden("This thread is hidden and can only be edited by an administrator");
        }
        thread.update(request.title().trim(), request.body().trim());
        return toResponse(threadRepository.save(thread));
    }

    public ThreadResponse deleteThread(String id) {
        ForumThread thread = requireEditableThread(id);
        AuthUser user = currentUser.require();
        if (!isAdmin(user) && !thread.getAuthorId().equals(user.id())) {
            throw ApiException.forbidden("Only the author or an administrator can delete this thread");
        }
        if (!isAdmin(user) && !thread.getStatus().isVisible()) {
            throw ApiException.forbidden("This thread is hidden and can only be deleted by an administrator");
        }
        thread.changeStatus(ThreadStatus.DELETED);
        return toResponse(threadRepository.save(thread));
    }

    public ThreadResponse moderateThread(String id, ThreadStatusRequest request) {
        requireAdmin();
        ForumThread thread = requireThread(id);
        if (!thread.getStatus().canTransitionTo(request.status())) {
            throw ApiException.conflict("Invalid thread status transition from "
                    + thread.getStatus() + " to " + request.status());
        }
        thread.changeStatus(request.status());
        return toResponse(threadRepository.save(thread));
    }

    public PageResponse<PostResponse> listPosts(String threadId, Pageable pageable) {
        ForumThread thread = requireThread(threadId);
        boolean admin = currentUser.isAdmin();
        if (!thread.getStatus().isVisible() && !admin) {
            throw ApiException.notFound("Thread not found");
        }
        Page<ForumPost> page = admin
                ? postRepository.findByThreadId(threadId, pageable)
                : postRepository.findByThreadIdAndStatus(threadId, PostStatus.VISIBLE, pageable);
        return PageResponse.from(page.map(PostResponse::from));
    }

    public PostResponse createPost(String threadId, CreatePostRequest request) {
        AuthUser user = currentUser.require();
        ForumThread thread = requireThread(threadId);
        if (!thread.getStatus().isVisible() && !isAdmin(user)) {
            throw ApiException.notFound("Thread not found");
        }
        if (!thread.getStatus().canReceivePosts()) {
            throw ApiException.conflict("This thread is locked and cannot receive new replies");
        }
        ForumPost post = new ForumPost(threadId, user.id(), user.fullName(), request.body().trim());
        ForumPost saved = postRepository.save(post);
        adjustThreadActivity(threadId, 1);
        return PostResponse.from(saved);
    }

    public PostResponse updatePost(String id, UpdatePostRequest request) {
        ForumPost post = requireEditablePost(id);
        AuthUser user = currentUser.require();
        if (!isAdmin(user) && !post.getAuthorId().equals(user.id())) {
            throw ApiException.forbidden("Only the author or an administrator can edit this reply");
        }
        if (!isAdmin(user) && !post.getStatus().isVisible()) {
            throw ApiException.forbidden("This reply is hidden and can only be edited by an administrator");
        }
        post.update(request.body().trim());
        return PostResponse.from(postRepository.save(post));
    }

    public PostResponse deletePost(String id) {
        ForumPost post = requireEditablePost(id);
        AuthUser user = currentUser.require();
        if (!isAdmin(user) && !post.getAuthorId().equals(user.id())) {
            throw ApiException.forbidden("Only the author or an administrator can delete this reply");
        }
        if (!isAdmin(user) && !post.getStatus().isVisible()) {
            throw ApiException.forbidden("This reply is hidden and can only be deleted by an administrator");
        }
        boolean wasVisible = post.getStatus().isVisible();
        post.changeStatus(PostStatus.DELETED);
        ForumPost saved = postRepository.save(post);
        if (wasVisible) {
            adjustThreadActivity(post.getThreadId(), -1);
        }
        return PostResponse.from(saved);
    }

    public PostResponse moderatePost(String id, PostStatusRequest request) {
        requireAdmin();
        ForumPost post = requireEditablePost(id);
        if (!post.getStatus().canTransitionTo(request.status())) {
            throw ApiException.conflict("Invalid reply status transition from "
                    + post.getStatus() + " to " + request.status());
        }
        boolean wasVisible = post.getStatus().isVisible();
        post.changeStatus(request.status());
        ForumPost saved = postRepository.save(post);
        boolean isVisible = post.getStatus().isVisible();
        int delta = (isVisible ? 1 : 0) - (wasVisible ? 1 : 0);
        if (delta != 0) {
            adjustThreadActivity(post.getThreadId(), delta);
        }
        return PostResponse.from(saved);
    }

    private PageResponse<ThreadResponse> threadPage(Page<ForumThread> page) {
        Map<String, String> categoryNames = categoryRepository.findAll().stream()
                .collect(Collectors.toMap(ForumCategory::getId, ForumCategory::getName));
        return PageResponse.from(page.map(thread -> ThreadResponse.from(
                thread,
                categoryNames.getOrDefault(thread.getCategoryId(), "Général"))));
    }

    private ThreadResponse toResponse(ForumThread thread) {
        String categoryName = categoryRepository.findById(thread.getCategoryId())
                .map(ForumCategory::getName)
                .orElse("Général");
        return ThreadResponse.from(thread, categoryName);
    }

    private ForumThread requireThread(String id) {
        return threadRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Thread not found"));
    }

    private ForumThread requireEditableThread(String id) {
        ForumThread thread = requireThread(id);
        if (thread.getStatus() == ThreadStatus.DELETED) {
            throw ApiException.notFound("Thread not found");
        }
        return thread;
    }

    private ForumPost requireEditablePost(String id) {
        ForumPost post = postRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Reply not found"));
        if (post.getStatus() == PostStatus.DELETED) {
            throw ApiException.notFound("Reply not found");
        }
        return post;
    }

    private AuthUser requireAdmin() {
        AuthUser user = currentUser.require();
        if (!isAdmin(user)) {
            throw ApiException.forbidden("Administrator role required");
        }
        return user;
    }

    private boolean isAdmin(AuthUser user) {
        return "ADMIN".equals(user.role());
    }

    /**
     * Keeps the denormalised reply count and last activity timestamp in sync without
     * round-tripping the whole thread document.
     */
    private void adjustThreadActivity(String threadId, int delta) {
        Query query = Query.query(Criteria.where("_id").is(threadId));
        Update update = new Update()
                .inc("replyCount", delta)
                .set("lastActivityAt", Instant.now())
                .set("updatedAt", Instant.now());
        mongoTemplate.updateFirst(query, update, ForumThread.class);
    }
}
