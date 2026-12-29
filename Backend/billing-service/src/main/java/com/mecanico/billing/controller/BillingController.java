package com.mecanico.billing.controller;

import com.mecanico.billing.dto.*;
import com.mecanico.billing.entity.InvoiceStatus;
import com.mecanico.billing.service.BillingService;
import com.mecanico.billing.service.InvoicePdfService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/billing")
@Tag(name = "Billing & Payment API", description = "Endpoints de tarification, facturation, commissions et abonnements (MS6)")
public class BillingController {

    private final BillingService billingService;
    private final InvoicePdfService invoicePdfService;

    public BillingController(BillingService billingService, InvoicePdfService invoicePdfService) {
        this.billingService = billingService;
        this.invoicePdfService = invoicePdfService;
    }

    // ==========================================
    // DEVIS / QUOTES
    // ==========================================

    @PostMapping("/quote")
    @Operation(summary = "GÃ©nÃ©rer et sauvegarder un devis de dÃ©pannage",
               description = "Calcule le prix kilomÃ©trique (2.50 TND/km), la majoration d'urgence et le montant estimatif total.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Devis calculÃ© et enregistrÃ© avec succÃ¨s"),
            @ApiResponse(responseCode = "400", description = "ParamÃ¨tres du devis invalides")
    })
    public ResponseEntity<QuoteResponse> calculateQuote(@Valid @RequestBody QuoteRequest request) {
        QuoteResponse response = billingService.calculateQuote(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/quotes")
    @Operation(summary = "Lister tous les devis Ã©mis")
    public ResponseEntity<List<QuoteResponse>> getAllQuotes() {
        return ResponseEntity.ok(billingService.getAllQuotes());
    }

    @GetMapping("/quotes/{id}")
    @Operation(summary = "Obtenir les dÃ©tails d'un devis par son identifiant")
    public ResponseEntity<QuoteResponse> getQuoteById(@PathVariable Long id) {
        return ResponseEntity.ok(billingService.getQuoteById(id));
    }

    // ==========================================
    // FACTURES / INVOICES
    // ==========================================

    @PostMapping("/invoices")
    @Operation(summary = "GÃ©nÃ©rer une facture d'intervention",
               description = "Applique les remises selon l'abonnement du conducteur (GOLD 15%, SILVER 5%) et calcule la commission plateforme (10%).")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Facture gÃ©nÃ©rÃ©e avec succÃ¨s en statut PENDING"),
            @ApiResponse(responseCode = "409", description = "Une facture existe dÃ©jÃ  pour cette intervention")
    })
    public ResponseEntity<InvoiceResponse> generateInvoice(@Valid @RequestBody InvoiceRequest request) {
        InvoiceResponse response = billingService.generateInvoice(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/invoices")
    @Operation(summary = "Lister toutes les factures")
    public ResponseEntity<List<InvoiceResponse>> getAllInvoices() {
        return ResponseEntity.ok(billingService.getAllInvoices());
    }

    @GetMapping("/invoices/search")
    @Operation(summary = "Rechercher, filtrer, trier et paginer les factures")
    public ResponseEntity<Page<InvoiceResponse>> searchInvoices(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) InvoiceStatus status,
            @RequestParam(required = false) BigDecimal minTotal,
            @RequestParam(required = false) BigDecimal maxTotal,
            @RequestParam(required = false) Long driverId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(billingService.searchInvoices(keyword, status, minTotal, maxTotal, driverId, pageable));
    }

    @GetMapping(value = "/invoices/{id}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Télécharger le reçu PDF officiel (ou avoir si REFUNDED) d'une facture")
    public ResponseEntity<byte[]> downloadInvoicePdf(@PathVariable Long id) {
        InvoiceResponse invoice = billingService.getInvoiceById(id);
        byte[] pdfBytes = invoicePdfService.generateInvoicePdf(invoice);
        String filename = invoice.getStatus() == InvoiceStatus.REFUNDED
                ? "Avoir_" + InvoicePdfService.formatCreditNoteRefCode(id) + ".pdf"
                : "Facture_" + InvoicePdfService.formatRefCode(id) + ".pdf";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    @GetMapping("/invoices/{id}/verify")
    @Operation(summary = "Vérifier l'authenticité d'une facture via QR code",
               description = "Retourne les informations certifiées de la facture (référence, statut, total, date de paiement et indicateur authentic).")
    public ResponseEntity<Map<String, Object>> verifyInvoice(
            @PathVariable Long id,
            @RequestParam(required = false) String ref) {
        InvoiceResponse invoice = billingService.getInvoiceById(id);
        String invoiceRef = InvoicePdfService.formatRefCode(id);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("invoiceRef", invoiceRef);
        if (invoice.getStatus() == InvoiceStatus.REFUNDED) {
            body.put("creditNoteRef", InvoicePdfService.formatCreditNoteRefCode(id));
        }
        body.put("status", invoice.getStatus());
        body.put("totalTnd", invoice.getTotal());
        body.put("paidAt", invoice.getPaidAt());
        body.put("authentic", true);
        if (ref != null && !ref.isBlank()) {
            String expectedCreditNote = InvoicePdfService.formatCreditNoteRefCode(id);
            body.put("refMatches", ref.equalsIgnoreCase(invoiceRef) || ref.equalsIgnoreCase(expectedCreditNote));
        }
        return ResponseEntity.ok(body);
    }

    @GetMapping("/invoices/{id}")
    @Operation(summary = "Consulter les dÃ©tails d'une facture par son ID")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Facture trouvÃ©e"),
            @ApiResponse(responseCode = "404", description = "Facture introuvable")
    })
    public ResponseEntity<InvoiceResponse> getInvoiceById(@PathVariable Long id) {
        return ResponseEntity.ok(billingService.getInvoiceById(id));
    }

    @GetMapping("/invoices/client/{clientId}")
    @Operation(summary = "Historique des factures d'un client / conducteur")
    public ResponseEntity<List<InvoiceResponse>> getClientInvoices(@PathVariable Long clientId) {
        return ResponseEntity.ok(billingService.getClientInvoices(clientId));
    }

    // ==========================================
    // STATE MACHINE / TRANSITIONS
    // ==========================================

    @PutMapping("/invoices/{id}/pay")
    @Operation(summary = "Marquer une facture comme payée (PAID)",
               description = "Transition autorisée uniquement depuis PENDING ou ISSUED. Accepte un paramètre optionnel redeemPoints.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Facture marquée comme PAID"),
            @ApiResponse(responseCode = "409", description = "Transition de statut interdite")
    })
    public ResponseEntity<InvoiceResponse> payInvoice(
            @PathVariable Long id,
            @RequestParam(required = false) Integer redeemPoints) {
        return ResponseEntity.ok(billingService.markAsPaid(id, redeemPoints));
    }

    @PostMapping("/invoices/{id}/refund")
    @Operation(summary = "Rembourser une facture rÃ©glÃ©e (REFUNDED)",
               description = "Transition autorisÃ©e uniquement depuis le statut PAID.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Facture marquÃ©e comme REFUNDED"),
            @ApiResponse(responseCode = "409", description = "Transition de statut interdite")
    })
    public ResponseEntity<InvoiceResponse> refundInvoice(@PathVariable Long id) {
        return ResponseEntity.ok(billingService.refundInvoice(id));
    }

    @PutMapping("/invoices/{id}/cancel")
    @Operation(summary = "Annuler une facture (CANCELLED)",
               description = "Transition autorisÃ©e uniquement depuis les statuts PENDING ou DRAFT.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Facture annulÃ©e"),
            @ApiResponse(responseCode = "409", description = "Transition de statut interdite")
    })
    public ResponseEntity<InvoiceResponse> cancelInvoice(@PathVariable Long id) {
        return ResponseEntity.ok(billingService.cancelInvoice(id));
    }

    // ==========================================
    // REVENUS & COMMISSIONS PRESTATAIRE
    // ==========================================

    @GetMapping("/revenue/{providerId}")
    @Operation(summary = "SynthÃ¨se financiÃ¨re et commissions d'un prestataire / garage",
               description = "Volume brut total, commissions plateforme dÃ©duites (10%), net reversÃ© au prestataire et interventions payÃ©es.")
    public ResponseEntity<ProviderRevenueResponse> getProviderRevenue(@PathVariable Long providerId) {
        return ResponseEntity.ok(billingService.getProviderRevenue(providerId));
    }

    @GetMapping(value = "/revenue/{providerId}/export", produces = "text/csv")
    @Operation(summary = "Exporter le rapport financier CSV d'un prestataire",
               description = "Télécharge un fichier CSV contenant toutes les factures PAID et REFUNDED du prestataire.")
    public ResponseEntity<byte[]> exportProviderRevenueCsv(@PathVariable Long providerId) {
        byte[] csvBytes = billingService.exportProviderRevenueCsv(providerId);
        String filename = "rapport_revenus_" + providerId + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvBytes);
    }

    @GetMapping("/stats")
    @Operation(summary = "Statistiques globales de facturation par statut, volume brut et commissions")
    public ResponseEntity<BillingStatsResponse> getBillingStats() {
        return ResponseEntity.ok(billingService.getBillingStats());
    }

    // ==========================================
    // ABONNEMENTS / SUBSCRIPTIONS
    // ==========================================

    @PostMapping("/subscriptions")
    @Operation(summary = "Souscrire ou activer un abonnement d'assistance",
               description = "Active un abonnement (FREE: 0 TND, SILVER: 29 TND, GOLD: 59 TND) pour un conducteur.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Abonnement activÃ© avec succÃ¨s")
    })
    public ResponseEntity<SubscriptionResponse> createSubscription(@Valid @RequestBody SubscriptionRequest request) {
        SubscriptionResponse response = billingService.createSubscription(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/subscriptions/user/{userId}")
    @Operation(summary = "Consulter l'abonnement actif d'un utilisateur")
    public ResponseEntity<SubscriptionResponse> getActiveSubscription(@PathVariable Long userId) {
        return ResponseEntity.ok(billingService.getActiveSubscription(userId));
    }

    @GetMapping(value = "/subscriptions/{id}/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Télécharger le reçu PDF officiel d'un abonnement")
    public ResponseEntity<byte[]> downloadSubscriptionReceiptPdf(@PathVariable Long id) {
        SubscriptionResponse sub = billingService.getSubscriptionById(id);
        byte[] pdfBytes = invoicePdfService.generateSubscriptionReceiptPdf(sub);
        String filename = "Recu_Abonnement_" + InvoicePdfService.formatSubscriptionRefCode(id) + ".pdf";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdfBytes);
    }

    @PostMapping("/subscriptions/process-renewals")
    @Operation(summary = "Traiter les renouvellements d'abonnements expirés",
               description = "Renouvelle pour 1 mois via points si suffisant (580 pts SILVER / 1180 pts GOLD), sinon rétrograde en FREE en conservant tous les points.")
    public ResponseEntity<List<SubscriptionResponse>> processExpiredRenewals() {
        return ResponseEntity.ok(billingService.processExpiredSubscriptions());
    }
}
