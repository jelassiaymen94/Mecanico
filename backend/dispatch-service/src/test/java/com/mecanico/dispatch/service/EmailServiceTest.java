package com.mecanico.dispatch.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class EmailServiceTest {

    @Mock
    private JavaMailSender mailSender;

    @Test
    void sendShouldUseConfiguredFromAndRecipient() {
        EmailService emailService = new EmailService(mailSender, true, "no-reply@mecanico.tn");

        boolean sent = emailService.send("customer@example.com", "Subject", "Body");

        assertThat(sent).isTrue();
        ArgumentCaptor<SimpleMailMessage> captor = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender).send(captor.capture());
        SimpleMailMessage message = captor.getValue();
        assertThat(message.getFrom()).isEqualTo("no-reply@mecanico.tn");
        assertThat(message.getTo()).containsExactly("customer@example.com");
        assertThat(message.getSubject()).isEqualTo("Subject");
        assertThat(message.getText()).isEqualTo("Body");
    }

    @Test
    void sendShouldSkipWhenDisabledOrRecipientBlank() {
        EmailService disabled = new EmailService(mailSender, false, "no-reply@mecanico.tn");
        EmailService enabled = new EmailService(mailSender, true, "no-reply@mecanico.tn");

        assertThat(disabled.send("customer@example.com", "Subject", "Body")).isFalse();
        assertThat(enabled.send("  ", "Subject", "Body")).isFalse();
        assertThat(enabled.send(null, "Subject", "Body")).isFalse();

        verify(mailSender, never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void sendShouldSwallowMailExceptions() {
        EmailService emailService = new EmailService(mailSender, true, "no-reply@mecanico.tn");
        doThrow(new MailSendException("SMTP down")).when(mailSender).send(any(SimpleMailMessage.class));

        boolean sent = emailService.send("customer@example.com", "Subject", "Body");

        assertThat(sent).isFalse();
    }
}
