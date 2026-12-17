
import { ChangeDetectionStrategy, Component, signal, WritableSignal } from '@angular/core';
import { CommonModule } from '@angular/common';

interface EmailTemplate {
  id: string;
  name: string;
  description: string;
  subject: string;
  body: string;
  placeholders: string[];
}

interface PushTemplate {
  id: string;
  name: string;
  description: string;
  title: string;
  body: string;
  placeholders: string[];
}

@Component({
  selector: 'app-notifications',
  templateUrl: './notifications.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class NotificationsComponent {
  activeTab = signal<'email' | 'push'>('email');
  showSaveConfirmation = signal(false);

  // --- Email Templates State ---
  emailTemplates: WritableSignal<EmailTemplate[]> = signal([
    {
      id: 'welcome',
      name: 'Welcome Email',
      description: 'Sent to new users upon successful registration.',
      subject: 'Welcome to Our Platform, {{userName}}!',
      body: `<h1>Hi {{userName}},</h1>
<p>We're thrilled to have you on board. Our platform is designed to connect you with the right people to build the next big thing.</p>
<p>Get started by completing your profile and exploring potential matches.</p>
<p>Best regards,<br>The Team</p>`,
      placeholders: ['{{userName}}']
    },
    {
      id: 'interest',
      name: 'Interest Received',
      description: 'Sent when another user shows interest in a user\'s profile.',
      subject: 'Someone is interested in your profile!',
      body: `<h1>Hi {{userName}},</h1>
<p>Good news! <strong>{{senderName}}</strong> has shown interest in your profile. This could be the start of a great collaboration.</p>
<p>Visit their profile to learn more and decide if you want to match.</p>
<p>Best regards,<br>The Team</p>`,
      placeholders: ['{{userName}}', '{{senderName}}']
    },
    {
      id: 'match',
      name: 'New Match',
      description: 'Sent to both users when a mutual match occurs.',
      subject: 'You have a new match! 🚀',
      body: `<h1>It's a Match, {{userName}}!</h1>
<p>You and <strong>{{matchName}}</strong> have both shown interest in each other. Congratulations!</p>
<p>Why not break the ice and start a conversation now? Good luck!</p>
<p>Best regards,<br>The Team</p>`,
      placeholders: ['{{userName}}', '{{matchName}}']
    },
  ]);
  selectedEmailTemplate = signal<EmailTemplate>(this.emailTemplates()[0]);

  // --- Push Templates State ---
  pushTemplates: WritableSignal<PushTemplate[]> = signal([
    {
      id: 'push_interest',
      name: 'Interest Received',
      description: 'Push notification when a user receives an interest.',
      title: 'New Interest Received!',
      body: '{{senderName}} is interested in your profile. Check them out!',
      placeholders: ['{{userName}}', '{{senderName}}']
    },
    {
      id: 'push_match',
      name: 'New Match',
      description: 'Push notification when a mutual match occurs.',
      title: 'You have a new match! ✨',
      body: 'You and {{matchName}} have matched. Start a conversation now!',
      placeholders: ['{{userName}}', '{{matchName}}']
    },
    {
      id: 'push_message',
      name: 'New Message',
      description: 'Push notification for a new chat message.',
      title: 'New Message from {{senderName}}',
      body: 'You have a new message waiting for you. Open the app to reply.',
      placeholders: ['{{userName}}', '{{senderName}}']
    }
  ]);
  selectedPushTemplate = signal<PushTemplate>(this.pushTemplates()[0]);
  
  // --- Methods ---
  
  selectEmailTemplate(templateId: string): void {
    const template = this.emailTemplates().find(t => t.id === templateId);
    if (template) {
      this.selectedEmailTemplate.set(template);
    }
  }

  updateEmailTemplate(field: 'subject' | 'body', value: string): void {
    this.selectedEmailTemplate.update(template => {
      if (template) {
        return { ...template, [field]: value };
      }
      return template;
    });
  }

  saveEmailTemplate(): void {
    const updatedTemplate = this.selectedEmailTemplate();
    if (updatedTemplate) {
      this.emailTemplates.update(templates => 
        templates.map(t => t.id === updatedTemplate.id ? updatedTemplate : t)
      );
      this.showSaveConfirmation.set(true);
      setTimeout(() => this.showSaveConfirmation.set(false), 3000);
    }
  }
  
  selectPushTemplate(templateId: string): void {
    const template = this.pushTemplates().find(t => t.id === templateId);
    if (template) {
      this.selectedPushTemplate.set(template);
    }
  }
  
  updatePushTemplate(field: 'title' | 'body', value: string): void {
    this.selectedPushTemplate.update(template => {
      if (template) {
        return { ...template, [field]: value };
      }
      return template;
    });
  }

  savePushTemplate(): void {
    const updatedTemplate = this.selectedPushTemplate();
    if (updatedTemplate) {
      this.pushTemplates.update(templates => 
        templates.map(t => t.id === updatedTemplate.id ? updatedTemplate : t)
      );
      this.showSaveConfirmation.set(true);
      setTimeout(() => this.showSaveConfirmation.set(false), 3000);
    }
  }
}
