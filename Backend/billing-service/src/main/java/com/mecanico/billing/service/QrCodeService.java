package com.mecanico.billing.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.EnumMap;
import java.util.Map;

/**
 * Generates PNG QR codes for invoice authenticity verification via ZXing.
 */
@Service
public class QrCodeService {

    private static final int DEFAULT_SIZE = 180;

    @Value("${billing.verify-base-url:http://localhost:8080/billing/invoices}")
    private String verifyBaseUrl;

    public String buildVerificationUrl(Long invoiceId, String refCode) {
        String encodedRef = URLEncoder.encode(refCode != null ? refCode : "", StandardCharsets.UTF_8);
        String base = verifyBaseUrl != null ? verifyBaseUrl.replaceAll("/+$", "") : "http://localhost:8080/billing/invoices";
        return base + "/" + invoiceId + "/verify?ref=" + encodedRef;
    }

    public byte[] generateInvoiceQrCode(Long invoiceId, String refCode) {
        String url = buildVerificationUrl(invoiceId, refCode);
        return generateQrCodePng(url, DEFAULT_SIZE, DEFAULT_SIZE);
    }

    public byte[] generateQrCodePng(String content, int width, int height) {
        try {
            QRCodeWriter writer = new QRCodeWriter();
            Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
            hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");
            hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
            hints.put(EncodeHintType.MARGIN, 1);

            BitMatrix bitMatrix = writer.encode(content, BarcodeFormat.QR_CODE, width, height, hints);
            try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
                MatrixToImageWriter.writeToStream(bitMatrix, "PNG", baos);
                return baos.toByteArray();
            }
        } catch (WriterException | IOException ex) {
            throw new IllegalStateException("Erreur lors de la génération du QR code", ex);
        }
    }
}
