
import { ChangeDetectionStrategy, Component, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ResolverService } from '@/src/app/services/resolver.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-feature-toggle',
  templateUrl: './feature-toggle.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
})
export class FeatureToggleComponent {
  // Signals for each feature toggle with default values
  investorModeEnabled = signal(true);
  chatEnabled = signal(true);
  newCategoryVisibilityEnabled = signal(false);
  geographyUnlockEnabled = signal(false);

  countries = [
    { name: 'Afghanistan', code: 'AFG' }, { name: 'Albania', code: 'ALB' }, { name: 'Algeria', code: 'DZA' },
    { name: 'Andorra', code: 'AND' }, { name: 'Angola', code: 'AGO' }, { name: 'Antigua and Barbuda', code: 'ATG' },
    { name: 'Argentina', code: 'ARG' }, { name: 'Armenia', code: 'ARM' }, { name: 'Australia', code: 'AUS' },
    { name: 'Austria', code: 'AUT' }, { name: 'Azerbaijan', code: 'AZE' }, { name: 'Bahamas', code: 'BHS' },
    { name: 'Bahrain', code: 'BHR' }, { name: 'Bangladesh', code: 'BGD' }, { name: 'Barbados', code: 'BRB' },
    { name: 'Belarus', code: 'BLR' }, { name: 'Belgium', code: 'BEL' }, { name: 'Belize', code: 'BLZ' },
    { name: 'Benin', code: 'BEN' }, { name: 'Bhutan', code: 'BTN' }, { name: 'Bolivia', code: 'BOL' },
    { name: 'Bosnia and Herzegovina', code: 'BIH' }, { name: 'Botswana', code: 'BWA' }, { name: 'Brazil', code: 'BRA' },
    { name: 'Brunei', code: 'BRN' }, { name: 'Bulgaria', code: 'BGR' }, { name: 'Burkina Faso', code: 'BFA' },
    { name: 'Burundi', code: 'BDI' }, { name: 'Cabo Verde', code: 'CPV' }, { name: 'Cambodia', code: 'KHM' },
    { name: 'Cameroon', code: 'CMR' }, { name: 'Canada', code: 'CAN' }, { name: 'Central African Republic', code: 'CAF' },
    { name: 'Chad', code: 'TCD' }, { name: 'Chile', code: 'CHL' }, { name: 'China', code: 'CHN' },
    { name: 'Colombia', code: 'COL' }, { name: 'Comoros', code: 'COM' }, { name: 'Congo, Democratic Republic of the', code: 'COD' },
    { name: 'Congo, Republic of the', code: 'COG' }, { name: 'Costa Rica', code: 'CRI' }, { name: 'Cote d\'Ivoire', code: 'CIV' },
    { name: 'Croatia', code: 'HRV' }, { name: 'Cuba', code: 'CUB' }, { name: 'Cyprus', code: 'CYP' },
    { name: 'Czech Republic', code: 'CZE' }, { name: 'Denmark', code: 'DNK' }, { name: 'Djibouti', code: 'DJI' },
    { name: 'Dominica', code: 'DMA' }, { name: 'Dominican Republic', code: 'DOM' }, { name: 'Ecuador', code: 'ECU' },
    { name: 'Egypt', code: 'EGY' }, { name: 'El Salvador', code: 'SLV' }, { name: 'Equatorial Guinea', code: 'GNQ' },
    { name: 'Eritrea', code: 'ERI' }, { name: 'Estonia', code: 'EST' }, { name: 'Eswatini', code: 'SWZ' },
    { name: 'Ethiopia', code: 'ETH' }, { name: 'Fiji', code: 'FJI' }, { name: 'Finland', code: 'FIN' },
    { name: 'France', code: 'FRA' }, { name: 'Gabon', code: 'GAB' }, { name: 'Gambia', code: 'GMB' },
    { name: 'Georgia', code: 'GEO' }, { name: 'Germany', code: 'DEU' }, { name: 'Ghana', code: 'GHA' },
    { name: 'Greece', code: 'GRC' }, { name: 'Grenada', code: 'GRD' }, { name: 'Guatemala', code: 'GTM' },
    { name: 'Guinea', code: 'GIN' }, { name: 'Guinea-Bissau', code: 'GNB' }, { name: 'Guyana', code: 'GUY' },
    { name: 'Haiti', code: 'HTI' }, { name: 'Honduras', code: 'HND' }, { name: 'Hungary', code: 'HUN' },
    { name: 'Iceland', code: 'ISL' }, { name: 'India', code: 'IND' }, { name: 'Indonesia', code: 'IDN' },
    { name: 'Iran', code: 'IRN' }, { name: 'Iraq', code: 'IRQ' }, { name: 'Ireland', code: 'IRL' },
    { name: 'Israel', code: 'ISR' }, { name: 'Italy', code: 'ITA' }, { name: 'Jamaica', code: 'JAM' },
    { name: 'Japan', code: 'JPN' }, { name: 'Jordan', code: 'JOR' }, { name: 'Kazakhstan', code: 'KAZ' },
    { name: 'Kenya', code: 'KEN' }, { name: 'Kiribati', code: 'KIR' }, { name: 'Korea, North', code: 'PRK' },
    { name: 'Korea, South', code: 'KOR' }, { name: 'Kosovo', code: 'XKX' }, { name: 'Kuwait', code: 'KWT' },
    { name: 'Kyrgyzstan', code: 'KGZ' }, { name: 'Laos', code: 'LAO' }, { name: 'Latvia', code: 'LVA' },
    { name: 'Lebanon', code: 'LBN' }, { name: 'Lesotho', code: 'LSO' }, { name: 'Liberia', code: 'LBR' },
    { name: 'Libya', code: 'LBY' }, { name: 'Liechtenstein', code: 'LIE' }, { name: 'Lithuania', code: 'LTU' },
    { name: 'Luxembourg', code: 'LUX' }, { name: 'Madagascar', code: 'MDG' }, { name: 'Malawi', code: 'MWI' },
    { name: 'Malaysia', code: 'MYS' }, { name: 'Maldives', code: 'MDV' }, { name: 'Mali', code: 'MLI' },
    { name: 'Malta', code: 'MLT' }, { name: 'Marshall Islands', code: 'MHL' }, { name: 'Mauritania', code: 'MRT' },
    { name: 'Mauritius', code: 'MUS' }, { name: 'Mexico', code: 'MEX' }, { name: 'Micronesia', code: 'FSM' },
    { name: 'Moldova', code: 'MDA' }, { name: 'Monaco', code: 'MCO' }, { name: 'Mongolia', code: 'MNG' },
    { name: 'Montenegro', code: 'MNE' }, { name: 'Morocco', code: 'MAR' }, { name: 'Mozambique', code: 'MOZ' },
    { name: 'Myanmar', code: 'MMR' }, { name: 'Namibia', code: 'NAM' }, { name: 'Nauru', code: 'NRU' },
    { name: 'Nepal', code: 'NPL' }, { name: 'Netherlands', code: 'NLD' }, { name: 'New Zealand', code: 'NZL' },
    { name: 'Nicaragua', code: 'NIC' }, { name: 'Niger', code: 'NER' }, { name: 'Nigeria', code: 'NGA' },
    { name: 'North Macedonia', code: 'MKD' }, { name: 'Norway', code: 'NOR' }, { name: 'Oman', code: 'OMN' },
    { name: 'Pakistan', code: 'PAK' }, { name: 'Palau', code: 'PLW' }, { name: 'Palestine State', code: 'PSE' },
    { name: 'Panama', code: 'PAN' }, { name: 'Papua New Guinea', code: 'PNG' }, { name: 'Paraguay', code: 'PRY' },
    { name: 'Peru', code: 'PER' }, { name: 'Philippines', code: 'PHL' }, { name: 'Poland', code: 'POL' },
    { name: 'Portugal', code: 'PRT' }, { name: 'Qatar', code: 'QAT' }, { name: 'Romania', code: 'ROU' },
    { name: 'Russia', code: 'RUS' }, { name: 'Rwanda', code: 'RWA' }, { name: 'Saint Kitts and Nevis', code: 'KNA' },
    { name: 'Saint Lucia', code: 'LCA' }, { name: 'Saint Vincent and the Grenadines', code: 'VCT' }, { name: 'Samoa', code: 'WSM' },
    { name: 'San Marino', code: 'SMR' }, { name: 'Sao Tome and Principe', code: 'STP' }, { name: 'Saudi Arabia', code: 'SAU' },
    { name: 'Senegal', code: 'SEN' }, { name: 'Serbia', code: 'SRB' }, { name: 'Seychelles', code: 'SYC' },
    { name: 'Sierra Leone', code: 'SLE' }, { name: 'Singapore', code: 'SGP' }, { name: 'Slovakia', code: 'SVK' },
    { name: 'Slovenia', code: 'SVN' }, { name: 'Solomon Islands', code: 'SLB' }, { name: 'Somalia', code: 'SOM' },
    { name: 'South Africa', code: 'ZAF' }, { name: 'South Sudan', code: 'SSD' }, { name: 'Spain', code: 'ESP' },
    { name: 'Sri Lanka', code: 'LKA' }, { name: 'Sudan', code: 'SDN' }, { name: 'Suriname', code: 'SUR' },
    { name: 'Sweden', code: 'SWE' }, { name: 'Switzerland', code: 'CHE' }, { name: 'Syria', code: 'SYR' },
    { name: 'Taiwan', code: 'TWN' }, { name: 'Tajikistan', code: 'TJK' }, { name: 'Tanzania', code: 'TZA' },
    { name: 'Thailand', code: 'THA' }, { name: 'Timor-Leste', code: 'TLS' }, { name: 'Togo', code: 'TGO' },
    { name: 'Tonga', code: 'TON' }, { name: 'Trinidad and Tobago', code: 'TTO' }, { name: 'Tunisia', code: 'TUN' },
    { name: 'Turkey', code: 'TUR' }, { name: 'Turkmenistan', code: 'TKM' }, { name: 'Tuvalu', code: 'TUV' },
    { name: 'Uganda', code: 'UGA' }, { name: 'Ukraine', code: 'UKR' }, { name: 'United Arab Emirates', code: 'ARE' },
    { name: 'United Kingdom', code: 'GBR' }, { name: 'United States', code: 'USA' }, { name: 'Uruguay', code: 'URY' },
    { name: 'Uzbekistan', code: 'UZB' }, { name: 'Vanuatu', code: 'VUT' }, { name: 'Vatican City', code: 'VAT' },
    { name: 'Venezuela', code: 'VEN' }, { name: 'Vietnam', code: 'VNM' }, { name: 'Yemen', code: 'YEM' },
    { name: 'Zambia', code: 'ZMB' }, { name: 'Zimbabwe', code: 'ZWE' },
  ];
  unlockedCountries = signal<string[]>(['USA', 'CAN', 'GBR']);
  countryDropdownOpen = signal(false);
  countrySearchTerm = signal('');

  showSaveConfirmation = signal(false);

  filteredCountries = computed(() => {
    const search = this.countrySearchTerm().toLowerCase();
    const selected = this.unlockedCountries();
    return this.countries
      .filter(country => !selected.includes(country.code))
      .filter(country => country.name.toLowerCase().includes(search));
  });

  constructor(private api: ResolverService) {

  }
  ngOnInit() {
    this.loadSettings();
  }

  loadSettings() {
  

    this.api.getSettings().subscribe({
      next: (res) => {
        this.investorModeEnabled.set(res.investorMode);
        this.chatEnabled.set(res.chatEnabled);
        this.newCategoryVisibilityEnabled.set(res.newCategoryVisibility);

        this.geographyUnlockEnabled.set(res.geographyUnlock.enabled);
        this.unlockedCountries.set(res.geographyUnlock.countries ?? []);

      },
      error: () => {
        Swal.fire('Error', 'Failed to load settings', 'error');
      },
    });
  }

  saveSettings(): void {
    const payload = {
      investorMode: this.investorModeEnabled(),
      chatEnabled: this.chatEnabled(),
      newCategoryVisibility: this.newCategoryVisibilityEnabled(),
      geographyUnlock: {
        enabled: this.geographyUnlockEnabled(),
        countries: this.geographyUnlockEnabled()
          ? this.unlockedCountries()
          : [],
      },
    };

    Swal.fire({
      title: 'Saving settings...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    this.api.saveSettings(payload).subscribe({

      next: () => {
        Swal.fire('Saved', 'Settings updated successfully', 'success');
        this.loadSettings(); // IMPORTANT
      },
      error: () => {
        Swal.fire('Error', 'Failed to save settings', 'error');
      },
    });
  }


  resetDefaults(): void {
    Swal.fire({
      title: 'Reset settings?',
      text: 'All settings will be restored to defaults',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Reset',
    }).then(result => {
      if (!result.isConfirmed) return;

      this.api.resetSettings().subscribe({
        next: () => {
          Swal.fire('Reset', 'Settings reset to defaults', 'success');
          this.loadSettings();
        },
        error: () => {
          Swal.fire('Error', 'Failed to reset settings', 'error');
        },
      });
    });
  }


  getCountryName(code: string): string {
    return this.countries.find(c => c.code === code)?.name || code;
  }

  closeCountryDropdown() {
    this.countryDropdownOpen.set(false);
  }

  handleDropdownBlur() {
    // Delay closing to allow click event on dropdown items to register
    setTimeout(() => this.closeCountryDropdown(), 150);
  }

  selectCountry(countryCode: string) {
    if (!this.unlockedCountries().includes(countryCode)) {
      this.unlockedCountries.update(current => [...current, countryCode]);
    }
    this.countrySearchTerm.set(''); // Clear search after selection
  }

  removeCountry(countryCode: string) {
    this.unlockedCountries.update(current => current.filter(c => c !== countryCode));
  }

  onCountrySearch(event: Event) {
    this.countrySearchTerm.set((event.target as HTMLInputElement).value);
  }
}
