package com.mecanico.review.forum.controller;

import com.mecanico.review.dto.PageResponse;
import com.mecanico.review.forum.domain.ThreadStatus;
import com.mecanico.review.forum.dto.PostResponse;
import com.mecanico.review.forum.dto.PostStatusRequest;
import com.mecanico.review.forum.dto.ThreadResponse;
import com.mecanico.review.forum.dto.ThreadStatusRequest;
import com.mecanico.review.forum.service.ForumService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/forum/admin")
@Tag(name = "Forum moderation", description = "MS5 - modération du forum (ADMIN)")
public class ForumAdminController {

    private final ForumService forumService;

    public ForumAdminController(ForumService forumService) {
        this.forumService = forumService;
    }

    @GetMapping("/threads")
    @Operation(summary = "Lister tous les sujets, tous statuts confondus (ADMIN)")
    public PageResponse<ThreadResponse> threads(
            @RequestParam(required = false) ThreadStatus status,
            @RequestParam(required = false) String categoryId,
            @PageableDefault(size = 10, sort = "lastActivityAt", direction = Sort.Direction.DESC)
            Pageable pageable) {
        return forumService.listForAdmin(status, categoryId, pageable);
    }

    @PutMapping("/threads/{id}/status")
    @Operation(summary = "Changer le statut d'un sujet : verrouiller, masquer, restaurer, supprimer (ADMIN)")
    public ThreadResponse moderateThread(@PathVariable String id,
                                         @Valid @RequestBody ThreadStatusRequest request) {
        return forumService.moderateThread(id, request);
    }

    @PutMapping("/posts/{id}/status")
    @Operation(summary = "Changer le statut d'une réponse : masquer, restaurer, supprimer (ADMIN)")
    public PostResponse moderatePost(@PathVariable String id,
                                     @Valid @RequestBody PostStatusRequest request) {
        return forumService.moderatePost(id, request);
    }
}
