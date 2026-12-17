
import { ChangeDetectionStrategy, Component, signal, OnInit } from '@angular/core';

interface Feature {
  name: string;
  phase: string;
  description: string;
  status: string;
}

interface FeatureGroup {
  groupName: string;
  features: Feature[];
}

@Component({
  selector: 'app-features',
  templateUrl: './features.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturesComponent implements OnInit {
  featureGroups = signal<FeatureGroup[]>([]);

  ngOnInit() {
    this.featureGroups.set(this.parseFeatureData());
  }

  private parseFeatureData(): FeatureGroup[] {
    const data = `Auth,Admin Login,1,Secure admin login,,Web,Pending
Auth,Role Guard,1,Only admin access,,Web,Pending
Auth,Session Management,1,Session & timeout handling,,Web,Pending
Dashboard,Total Users,1,All registered users,,Web,Pending
Dashboard,Founders Count,1,Users building startups,,Web,Pending
Dashboard,Co-Founders Count,1,Users joining startups,,Web,Pending
Dashboard,Investors Count,1,Investor profiles,,Web,Pending
Dashboard,Total Interests,1,Interests sent,,Web,Pending
Dashboard,Total Matches,1,Successful matches,,Web,Pending
Dashboard,Revenue Graph,1,Subscription earnings,,Web,Pending
User Management,User List,1,List all users,,Web,Pending
User Management,Filter by Role,1,Founder / Co-Founder / Investor,,Web,Pending
User Management,Search User,1,Name / email / phone,,Web,Pending
User Management,Activate / Deactivate,1,Enable or disable user,,Web,Pending
User Management,Ban / Suspend,1,Abuse or policy violation,,Web,Pending
User Management,Impersonate User,1,Admin login as user,,Web,Pending
Category Master,Create Category,1,"EV, AI, SaaS, D2C",,Web,Pending
Category Master,Edit Category,1,"Name, icon, order",,Web,Pending
Category Master,Active / Inactive,1,Show/hide in app,,Web,Pending
Role Master,Create Role,1,"Founder, CTO, CMO, Advisor",,Web,Pending
Role Master,Role Type,1,Builder / Joiner / Investor,,Web,Pending
Role Master,Active Toggle,1,Enable/disable role,,Web,Pending
Skill Master,Create Skill,1,"React, Sales, Fundraising",,Web,Pending
Skill Master,Skill Weight,1,Matching priority,,Web,Pending
Skill Master,Active Toggle,1,Show/hide skill,,Web,Pending
Stage Master,Add Stage,1,"Idea, MVP, Revenue",,Web,Pending
Stage Master,Edit Stage,1,Rename / reorder,,Web,Pending
Matching Rules,Skill Weight %,1,Skill importance,,Web,Pending
Matching Rules,Category Match,1,Same industry boost,,Web,Pending
Matching Rules,Stage Compatibility,1,Stage-based matching,,Web,Pending
Matching Rules,Geography Priority,1,Local/global preference,,Web,Pending
Feature Toggle,Enable Investor Mode,1,Turn on investor module,,Web,Pending
Feature Toggle,Enable Chat,1,Global chat control,,Web,Pending
Feature Toggle,Enable New Category,1,Instant visibility,,Web,Pending
Feature Toggle,Geography Unlock,1,Country-based access,,Web,Pending
Subscription,Plan CRUD,1,Free / Premium / Pro,,Web,Pending
Subscription,Swipe Limits,1,Per plan limit,,Web,Pending
Subscription,Interest Limits,1,Daily interest cap,,Web,Pending
Revenue,Transaction List,1,Payment logs,,Web,Pending
Revenue,Export CSV,1,Finance reports,,Web,Pending
CMS,Terms & Privacy,1,Static pages,,Web,Pending
CMS,FAQ,1,Help content,,Web,Pending
Notifications,Email Templates,1,Interest / Match mail,,Web,Pending
Notifications,Push Templates,1,App notifications,,Web,Pending
Package System,Create Package,1,Admin creates Free / Premium / Pro / Investor plans,,Web,Pending
Package System,Edit Package,1,"Update price, duration, limits",,Web,Pending
Package System,Delete / Disable Package,1,Retire or pause plans,,Web,Pending
Package System,Role Mapping,1,Assign package to specific roles,,Web,Pending
Package System,Feature Mapping,1,Map features to package,,Web,Pending
Package System,Pricing Management,1,Monthly / yearly pricing,,Web,Pending
Package System,Discount / Offer,2,Coupons & promotions,,Web,Pending
Package System,Package Priority Weight,2,Discovery ranking boost,,Web,Pending`;

    const lines = data.trim().split('\n');
    const groups: { [key: string]: Feature[] } = {};

    lines.forEach(line => {
      const parts = line.split(',');
      const groupName = parts[0].trim();
      if (!groupName) return;

      if (!groups[groupName]) {
        groups[groupName] = [];
      }
      
      groups[groupName].push({
        name: parts[1].trim(),
        phase: parts[2].trim(),
        description: parts[3].trim().replace(/"/g, ''),
        status: parts[6].trim()
      });
    });

    return Object.keys(groups).map(key => ({
      groupName: key,
      features: groups[key]
    }));
  }
}
