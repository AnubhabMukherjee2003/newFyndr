
import { ChangeDetectionStrategy, Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolverService } from '../../../services/resolver.service';

export interface Faq {
  id: number;
  question: string;
  answer: string;
  displayOrder?: number;
}

@Component({
  selector: 'app-cms',
  templateUrl: './cms.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class CmsComponent implements OnInit {
  private resolver = inject(ResolverService);
  activeTab = signal<'terms' | 'faq'>('terms');

  // --- Terms & Privacy State ---
  selectedPolicy = signal<'terms' | 'privacy'>('terms');
  termsContent = signal<string>(`
Welcome to our application!

These terms and conditions outline the rules and regulations for the use of our application.

By accessing this application we assume you accept these terms and conditions. Do not continue to use our application if you do not agree to take all of the terms and conditions stated on this page.

The following terminology applies to these Terms and Conditions, Privacy Statement and Disclaimer Notice and all Agreements: "Client", "You" and "Your" refers to you, the person log on this application and compliant to the Company’s terms and conditions. "The Company", "Ourselves", "We", "Our" and "Us", refers to our Company. "Party", "Parties", or "Us", refers to both the Client and ourselves.

**Cookies**
We employ the use of cookies. By accessing our application, you agreed to use cookies in agreement with the our Privacy Policy.
  `);

  privacyContent = signal<string>(`
Your privacy is important to us. It is our policy to respect your privacy regarding any information we may collect from you across our application.

**1. Information we collect**
Log data: When you visit our application, our servers may automatically log the standard data provided by your device’s web browser.

**2. Legal bases for processing**
We will process your personal information lawfully, fairly and in a transparent manner.

**3. Security of your personal information**
We will protect personal information by reasonable security safeguards against loss and theft, as well as unauthorized access, disclosure, copying, use or modification.
  `);
  
  showSaveConfirmation = signal(false);

  // --- FAQ State ---
  faqs = signal<Faq[]>([]);
  
  openFaqId = signal<number | null>(null);

  // FAQ Modal State
  showFaqModal = signal(false);
  editingFaq = signal<Faq | null>(null);
  faqFormError = signal<string | null>(null);
  
  // A single signal for form data
  faqFormData = signal({ question: '', answer: '' });

  ngOnInit() {
    this.loadFaqs();
    this.loadCmsPages();
  }

  // --- Load Data Methods ---
  loadFaqs() {
    this.resolver.getFaqs().subscribe({
      next: (data) => {
        this.faqs.set(data);
      },
      error: (err) => {
        console.error('Failed to load FAQs:', err);
      }
    });
  }

  loadCmsPages() {
    // Load Terms
    this.resolver.getCmsPage('terms').subscribe({
      next: (data) => {
        this.termsContent.set(data.content || '');
      },
      error: (err) => {
        console.error('Failed to load terms:', err);
      }
    });

    // Load Privacy
    this.resolver.getCmsPage('privacy').subscribe({
      next: (data) => {
        this.privacyContent.set(data.content || '');
      },
      error: (err) => {
        console.error('Failed to load privacy:', err);
      }
    });
  }

  // --- Methods for Terms & Privacy ---
  savePolicy() {
    const slug = this.selectedPolicy();
    const content = slug === 'terms' ? this.termsContent() : this.privacyContent();
    
    this.resolver.updateCmsPage(slug, { content }).subscribe({
      next: () => {
        this.showSaveConfirmation.set(true);
        setTimeout(() => this.showSaveConfirmation.set(false), 3000);
      },
      error: (err) => {
        console.error('Failed to save policy:', err);
        alert('Failed to save policy. Please try again.');
      }
    });
  }
  
  updateFaqFormData(field: 'question' | 'answer', value: string) {
    this.faqFormData.update(data => ({ ...data, [field]: value }));
  }

  // --- Methods for FAQ ---
  toggleFaq(id: number) {
    this.openFaqId.update(currentId => (currentId === id ? null : id));
  }
  
  openAddFaqModal() {
    this.editingFaq.set(null);
    this.faqFormData.set({ question: '', answer: '' });
    this.faqFormError.set(null);
    this.showFaqModal.set(true);
  }
  
  openEditFaqModal(faq: Faq) {
    this.editingFaq.set(faq);
    this.faqFormData.set({ question: faq.question, answer: faq.answer });
    this.faqFormError.set(null);
    this.showFaqModal.set(true);
  }

  closeFaqModal() {
    this.showFaqModal.set(false);
    this.editingFaq.set(null);
  }

  saveFaq() {
    const { question, answer } = this.faqFormData();
    if (!question || !answer) {
      this.faqFormError.set('Both Question and Answer are required.');
      return;
    }

    const currentFaq = this.editingFaq();
    if (currentFaq) {
      // Update existing FAQ
      this.resolver.updateFaq(currentFaq.id, { question, answer }).subscribe({
        next: () => {
          this.faqs.update(faqs => 
            faqs.map(f => f.id === currentFaq.id ? { ...f, question, answer } : f)
          );
          this.closeFaqModal();
        },
        error: (err) => {
          console.error('Failed to update FAQ:', err);
          this.faqFormError.set('Failed to update FAQ. Please try again.');
        }
      });
    } else {
      // Add new FAQ
      this.resolver.createFaq({ question, answer }).subscribe({
        next: (newFaq) => {
          this.faqs.update(faqs => [...faqs, newFaq]);
          this.closeFaqModal();
        },
        error: (err) => {
          console.error('Failed to create FAQ:', err);
          this.faqFormError.set('Failed to create FAQ. Please try again.');
        }
      });
    }
  }

  deleteFaq(faqId: number) {
    if (confirm('Are you sure you want to delete this FAQ?')) {
      this.resolver.deleteFaq(faqId).subscribe({
        next: () => {
          this.faqs.update(faqs => faqs.filter(f => f.id !== faqId));
        },
        error: (err) => {
          console.error('Failed to delete FAQ:', err);
          alert('Failed to delete FAQ. Please try again.');
        }
      });
    }
  }
}