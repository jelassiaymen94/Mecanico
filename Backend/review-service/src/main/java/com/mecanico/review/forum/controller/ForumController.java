package com.mecanico.review.forum.controller;

import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.forum.dto.CategoryResponse;
import com.mecanico.review.forum.dto.CreatePostRequest;
import com.mecanico.review.forum.dto.CreateThreadRequest;
import com.mecanico.review.forum.dto.PostResponse;
import com.mecanico.review.forum.dto.ThreadResponse;
import com.mecanico.review.forum.dto.UpdatePostRequest;
import com.mecanico.review.forum.dto.UpdateThreadRequest;
import com.mecanico.review.forum.service.ForumService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/forum")
@Tag(name = "Forum", description = "MS5 - forum général : sujets, réponses et règles de publication")
public class ForumController {

    private final ForumService forumService;

    public ForumController(ForumService forumService) {
        this.forumService = forumService;
    }

    @GetMapping("/categories")
    @Operation(summary = "Lister les catégories du forum")
    public List<CategoryResponse> categories() {
        return forumService.categories();
    }

    @GetMapping("/threads")
    @Operation(summary = "Lister les sujets visibles, éventuellement filtrés par catégorie")
    public PageResponse<ThreadResponse> threads(
            @RequestParam(required = false) String categoryId,
            @PageableDefault(size = 10, sort = "lastActivityAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return forumService.listThreads(categoryId, pageable);
    }

    @PostMapping("/threads")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Créer un sujet")
    public ThreadResponse createThread(@Valid @RequestBody CreateThreadRequest request) {
        return forumService.createThread(request);
    }

    @GetMapping("/threads/{id}")
    @Operation(summary = "Consulter un sujet")
    public ThreadResponse thread(@PathVariable String id) {
        return forumService.getThread(id);
    }

    @PutMapping("/threads/{id}")
    @Operation(summary = "Modifier un sujet (auteur ou administrateur)")
    public ThreadResponse updateThread(@PathVariable String id,
                                       @Valid @RequestBody UpdateThreadRequest request) {
        return forumService.updateThread(id, request);
    }

    @DeleteMapping("/threads/{id}")
    @Operation(summary = "Supprimer logiquement un sujet (auteur ou administrateur)")
    public ThreadResponse deleteThread(@PathVariable String id) {
        return forumService.deleteThread(id);
    }

    @GetMapping("/threads/{id}/posts")
    @Operation(summary = "Lister les réponses d'un sujet")
    public PageResponse<PostResponse> posts(
            @PathVariable String id,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.ASC)
            Pageable pageable) {
        return forumService.listPosts(id, pageable);
    }

    @PostMapping("/threads/{id}/posts")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Répondre à un sujet ouvert")
    public PostResponse reply(@PathVariable String id, @Valid @RequestBody CreatePostRequest request) {
        return forumService.createPost(id, request);
    }

    @PutMapping("/posts/{id}")
    @Operation(summary = "Modifier une réponse (auteur ou administrateur)")
    public PostResponse updatePost(@PathVariable String id,
                                   @Valid @RequestBody UpdatePostRequest request) {
        return forumService.updatePost(id, request);
    }

    @DeleteMapping("/posts/{id}")
    @Operation(summary = "Supprimer logiquement une réponse (auteur ou administrateur)")
    public PostResponse deletePost(@PathVariable String id) {
        return forumService.deletePost(id);
    }
}
