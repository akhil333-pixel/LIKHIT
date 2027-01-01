/**
 * @fileoverview Indian Rental / Lease Agreement template definition.
 * Contains field definitions and the full legal template text with
 * {{PLACEHOLDER}} tokens for dynamic substitution.
 */

const rentalAgreementTemplate = {
  id: 'rental-agreement',
  name: 'Rental / Lease Agreement',
  jurisdiction: 'India (Generic)',
  version: '1.0',
  description:
    'A comprehensive residential rental/lease agreement compliant with Indian tenancy laws. Suitable for use across most Indian states.',

  expectedDocuments: [
    {
      slotId: 'landlord_doc',
      label: 'Landlord / Lessor ID Document (Owner)',
      party: 'landlord',
      description: 'Aadhaar or PAN Card of the Landlord / Property Owner',
      required: true,
    },
    {
      slotId: 'tenant_doc',
      label: 'Tenant / Lessee ID Document (Renter)',
      party: 'tenant',
      description: 'Aadhaar or PAN Card of the Tenant / Lessee',
      required: true,
    },
  ],

  styling: {
    fontFamily: 'times',
    fontSize: 11,
    lineHeight: 1.35,
    alignment: 'justify',
    hasStampPaperSpacing: true,
  },

  fields: [
    // ── Landlord Info ────────────────────────────────────────────
    {
      key: 'landlord_full_name',
      label: 'Landlord Full Name',
      type: 'text',
      required: true,
      group: 'landlord_info',
      placeholder: 'e.g. Ramesh Kumar Sharma',
    },
    {
      key: 'landlord_father_or_spouse_name',
      label: "Landlord's Father/Spouse Name",
      type: 'text',
      required: false,
      group: 'landlord_info',
      placeholder: 'e.g. S/o Mohan Lal Sharma',
    },
    {
      key: 'landlord_address',
      label: 'Landlord Permanent Address',
      type: 'textarea',
      required: true,
      group: 'landlord_info',
      placeholder: 'Full permanent address',
    },
    {
      key: 'landlord_id_number',
      label: 'Landlord Aadhaar / PAN Number',
      type: 'text',
      required: false,
      group: 'landlord_info',
      placeholder: 'e.g. XXXX-XXXX-1234',
    },

    // ── Tenant Info ──────────────────────────────────────────────
    {
      key: 'tenant_full_name',
      label: 'Tenant Full Name',
      type: 'text',
      required: true,
      group: 'tenant_info',
      placeholder: 'e.g. Priya Nair',
    },
    {
      key: 'tenant_father_or_spouse_name',
      label: "Tenant's Father/Spouse Name",
      type: 'text',
      required: false,
      group: 'tenant_info',
      placeholder: 'e.g. D/o Suresh Nair',
    },
    {
      key: 'tenant_address',
      label: 'Tenant Permanent Address',
      type: 'textarea',
      required: true,
      group: 'tenant_info',
      placeholder: 'Full permanent address',
    },
    {
      key: 'tenant_id_number',
      label: 'Tenant Aadhaar / PAN Number',
      type: 'text',
      required: false,
      group: 'tenant_info',
      placeholder: 'e.g. XXXX-XXXX-5678',
    },

    // ── Property Details ─────────────────────────────────────────
    {
      key: 'property_address',
      label: 'Property Address',
      type: 'textarea',
      required: true,
      group: 'property_details',
      placeholder: 'Full address of the rental property',
    },
    {
      key: 'property_type',
      label: 'Property Type',
      type: 'select',
      required: true,
      group: 'property_details',
      placeholder: 'Apartment / Independent House / Villa / Studio',
      options: ['Apartment', 'Independent House', 'Villa', 'Studio', 'PG / Shared', 'Commercial Space', 'Other'],
    },
    {
      key: 'property_description',
      label: 'Property Description',
      type: 'textarea',
      required: false,
      group: 'property_details',
      placeholder: 'e.g. 2BHK fully furnished apartment on 3rd floor with balcony, covered parking',
    },

    // ── Rental Terms ─────────────────────────────────────────────
    {
      key: 'monthly_rent',
      label: 'Monthly Rent (₹)',
      type: 'number',
      required: true,
      group: 'rental_terms',
      placeholder: 'e.g. 25000',
    },
    {
      key: 'monthly_rent_words',
      label: 'Monthly Rent (in words)',
      type: 'text',
      required: false,
      group: 'rental_terms',
      placeholder: 'e.g. Twenty-Five Thousand Rupees Only',
    },
    {
      key: 'security_deposit',
      label: 'Security Deposit (₹)',
      type: 'number',
      required: true,
      group: 'rental_terms',
      placeholder: 'e.g. 75000',
    },
    {
      key: 'security_deposit_words',
      label: 'Security Deposit (in words)',
      type: 'text',
      required: false,
      group: 'rental_terms',
      placeholder: 'e.g. Seventy-Five Thousand Rupees Only',
    },
    {
      key: 'lease_start_date',
      label: 'Lease Start Date',
      type: 'date',
      required: true,
      group: 'rental_terms',
      placeholder: 'DD/MM/YYYY',
    },
    {
      key: 'lease_duration',
      label: 'Lease Duration (months)',
      type: 'number',
      required: true,
      group: 'rental_terms',
      placeholder: 'e.g. 11',
    },
    {
      key: 'payment_due_date',
      label: 'Rent Payment Due Date (day of month)',
      type: 'number',
      required: true,
      group: 'rental_terms',
      placeholder: 'e.g. 5',
    },
    {
      key: 'maintenance_charges',
      label: 'Monthly Maintenance Charges (₹)',
      type: 'text',
      required: false,
      group: 'rental_terms',
      placeholder: 'e.g. 3000 or Included in rent',
    },
    {
      key: 'notice_period',
      label: 'Notice Period (months)',
      type: 'number',
      required: true,
      group: 'rental_terms',
      placeholder: 'e.g. 2',
    },
    {
      key: 'lock_in_period',
      label: 'Lock-in Period (months)',
      type: 'number',
      required: false,
      group: 'rental_terms',
      placeholder: 'e.g. 6',
    },

    // ── Other Details ────────────────────────────────────────────
    {
      key: 'max_occupants',
      label: 'Maximum Number of Occupants',
      type: 'number',
      required: false,
      group: 'other_details',
      placeholder: 'e.g. 4',
    },
    {
      key: 'electricity_responsibility',
      label: 'Electricity Charges Borne By',
      type: 'select',
      required: false,
      group: 'other_details',
      placeholder: 'Tenant / Landlord',
      options: ['Tenant', 'Landlord', 'Shared Equally'],
    },
    {
      key: 'water_responsibility',
      label: 'Water Charges Borne By',
      type: 'select',
      required: false,
      group: 'other_details',
      placeholder: 'Tenant / Landlord',
      options: ['Tenant', 'Landlord', 'Shared Equally'],
    },
    {
      key: 'renewal_terms',
      label: 'Renewal Terms',
      type: 'textarea',
      required: false,
      group: 'other_details',
      placeholder: 'e.g. Renewable by mutual consent with a 10% annual rent escalation',
    },
    {
      key: 'special_terms',
      label: 'Special Terms & Conditions',
      type: 'textarea',
      required: false,
      group: 'other_details',
      placeholder: 'Any additional terms agreed upon by both parties',
    },
    {
      key: 'agreement_date',
      label: 'Date of Agreement',
      type: 'date',
      required: true,
      group: 'other_details',
      placeholder: 'DD/MM/YYYY',
    },
    {
      key: 'agreement_place',
      label: 'Place of Agreement',
      type: 'text',
      required: true,
      group: 'other_details',
      placeholder: 'e.g. Bengaluru, Karnataka',
    },
  ],

  template: `RENTAL / LEASE AGREEMENT

This Rental Agreement ("Agreement") is executed on this {{agreement_date}} at {{agreement_place}}.

BETWEEN

{{landlord_full_name}}, {{landlord_father_or_spouse_name}}, residing at {{landlord_address}}, bearing identification number {{landlord_id_number}} (hereinafter referred to as the "LANDLORD" / "LESSOR", which expression shall, unless repugnant to the context or meaning thereof, include his/her heirs, executors, administrators, legal representatives and assigns) of the FIRST PART;

AND

{{tenant_full_name}}, {{tenant_father_or_spouse_name}}, residing at {{tenant_address}}, bearing identification number {{tenant_id_number}} (hereinafter referred to as the "TENANT" / "LESSEE", which expression shall, unless repugnant to the context or meaning thereof, include his/her heirs, executors, administrators, legal representatives and assigns) of the SECOND PART.

WHEREAS the Landlord is the lawful owner of the property described herein and has agreed to let out the said premises to the Tenant, and the Tenant has agreed to take the same on rent, subject to the terms and conditions set forth in this Agreement.

NOW, THEREFORE, in consideration of the mutual covenants and agreements herein contained, and for other good and valuable consideration, the receipt and sufficiency of which are hereby acknowledged, the parties agree as follows:


1. DESCRIPTION OF PREMISES

The Landlord hereby lets out and the Tenant hereby takes on rent the premises situated at:

Address: {{property_address}}
Type: {{property_type}}
Description: {{property_description}}

(hereinafter referred to as the "Demised Premises" or "Premises").


2. TERM AND COMMENCEMENT

The tenancy under this Agreement shall commence on {{lease_start_date}} and shall remain in force for a period of {{lease_duration}} month(s), unless terminated earlier in accordance with the terms herein.


3. MONTHLY RENT

The Tenant shall pay to the Landlord a monthly rent of Rs. {{monthly_rent}}/- (Rupees {{monthly_rent_words}}) for the use and occupation of the Demised Premises. The rent shall be exclusive of all utility charges unless otherwise specified in this Agreement.


4. SECURITY DEPOSIT

(a) The Tenant has deposited with the Landlord a sum of Rs. {{security_deposit}}/- (Rupees {{security_deposit_words}}) as an interest-free refundable security deposit at the time of execution of this Agreement.

(b) The said security deposit shall be refunded by the Landlord to the Tenant at the time of vacating the Premises, after deducting any outstanding dues, damages to the property beyond normal wear and tear, unpaid utility bills, or any other amounts recoverable under this Agreement.

(c) The security deposit shall not be adjusted against rent during the subsistence of this Agreement.


5. PAYMENT OF RENT

(a) The rent shall be payable on or before the {{payment_due_date}} day of every English calendar month.

(b) Payment shall be made through bank transfer, cheque, UPI, or any other mutually agreed electronic mode, directly to the Landlord or to the bank account designated by the Landlord.

(c) In the event of delayed payment beyond seven (7) days from the due date, the Tenant shall be liable to pay a late fee of two percent (2%) of the monthly rent for each week of delay.


6. MAINTENANCE AND REPAIRS

(a) Monthly maintenance charges of Rs. {{maintenance_charges}}/- shall be borne as agreed between the parties.

(b) The Tenant shall maintain the Premises in good and habitable condition and shall not cause any damage to the property or its fixtures.

(c) Minor repairs and day-to-day maintenance (up to Rs. 2,000/- per instance) shall be the responsibility of the Tenant.

(d) Major structural repairs, repairs to plumbing, electrical wiring, and fixtures installed by the Landlord shall be the responsibility of the Landlord, provided the damage is not caused by the negligence or misuse of the Tenant.

(e) The Tenant shall not make any structural alterations, additions, or modifications to the Premises without the prior written consent of the Landlord.


7. USE OF PREMISES

(a) The Tenant shall use the Premises solely for residential purposes and shall not carry on any commercial or illegal activity in or from the Premises.

(b) The Tenant shall not use the Premises for any purpose that is unlawful, immoral, or that may cause nuisance or annoyance to the neighbours or other occupants of the building/locality.

(c) The Tenant shall comply with all applicable laws, rules, regulations, and bye-laws of the local authority, housing society, or resident welfare association.


8. SUBLETTING AND ASSIGNMENT

(a) The Tenant shall not sublet, assign, transfer, or part with possession of the Premises or any part thereof to any third party without the prior written consent of the Landlord.

(b) Any unauthorised subletting or assignment shall be deemed a material breach of this Agreement and shall entitle the Landlord to terminate the tenancy forthwith.


9. TERMINATION AND NOTICE

(a) Either party may terminate this Agreement by giving {{notice_period}} month(s) prior written notice to the other party.

(b) Upon termination or expiry of this Agreement, the Tenant shall peacefully vacate and hand over vacant possession of the Premises to the Landlord in the same condition as at the commencement of the tenancy, subject to normal wear and tear.

(c) The Landlord may terminate this Agreement immediately and without notice in the event of:
    (i) Non-payment of rent for two (2) consecutive months;
    (ii) Breach of any material term or condition of this Agreement;
    (iii) Use of the Premises for any unlawful purpose;
    (iv) Causing damage to the Premises or creating nuisance.


10. LOCK-IN PERIOD

The initial {{lock_in_period}} month(s) from the date of commencement shall be the lock-in period, during which neither party shall be entitled to terminate this Agreement. In the event that either party terminates the Agreement during the lock-in period, the defaulting party shall compensate the other party with an amount equivalent to the rent for the remaining lock-in period.


11. ELECTRICITY AND WATER

(a) Electricity charges shall be borne by the {{electricity_responsibility}}.

(b) Water charges shall be borne by the {{water_responsibility}}.

(c) The Tenant shall ensure that all utility bills pertaining to the Premises are paid on time during the tenancy period. Any unpaid utility bills at the time of vacating shall be deducted from the security deposit.


12. OCCUPANTS

(a) The maximum number of persons permitted to reside in the Premises shall be {{max_occupants}} person(s).

(b) The Tenant shall inform the Landlord of the identity and details of all persons residing in the Premises and shall promptly notify the Landlord of any changes therein.

(c) The Tenant shall be responsible for the conduct and behaviour of all occupants and guests at the Premises.


13. GENERAL CONDITIONS

(a) The Tenant shall allow the Landlord or his/her authorised representative to inspect the Premises at reasonable hours, after giving prior intimation of at least twenty-four (24) hours.

(b) The Tenant shall be responsible for obtaining police verification and registration of the tenancy as required under applicable local laws.

(c) All taxes, cesses, and levies in respect of the property payable to the government or local authority shall be borne by the Landlord, unless otherwise agreed in writing.

(d) The Tenant shall not keep any pets on the Premises without the prior written consent of the Landlord.

(e) The Tenant shall ensure that the Premises are adequately insured for the Tenant's personal belongings. The Landlord shall not be liable for any loss or damage to the Tenant's belongings.

(f) Upon vacating the Premises, the Tenant shall hand over all keys, access cards, and remote controls to the Landlord.


14. RENEWAL

{{renewal_terms}}

In the absence of any specific renewal terms stated above, this Agreement shall be renewable upon mutual consent of both parties on revised terms and conditions, including revision of rent, to be mutually agreed upon at least one (1) month prior to the expiry of this Agreement.


15. SPECIAL TERMS AND CONDITIONS

{{special_terms}}

The above special terms, if any, shall be binding on both parties and shall form an integral part of this Agreement. In the event of any conflict between the special terms and the general terms of this Agreement, the special terms shall prevail.


16. INDEMNIFICATION

The Tenant shall indemnify and hold harmless the Landlord against all claims, damages, losses, costs, and expenses arising out of or in connection with the Tenant's use and occupation of the Premises, including but not limited to any breach of the terms of this Agreement.


17. FORCE MAJEURE

Neither party shall be held liable for failure to perform its obligations under this Agreement due to causes beyond the reasonable control of the parties, including but not limited to natural disasters, acts of God, war, terrorism, pandemic, epidemic, government orders, or any other force majeure event.


18. DISPUTE RESOLUTION

(a) Any dispute or difference arising out of or in connection with this Agreement shall first be attempted to be resolved amicably through mutual discussion and negotiation between the parties.

(b) If the dispute is not resolved amicably within thirty (30) days, it shall be referred to a sole arbitrator mutually appointed by both parties, and the arbitration shall be conducted in accordance with the provisions of the Arbitration and Conciliation Act, 1996, as amended from time to time.

(c) The venue of arbitration shall be {{agreement_place}}, and the language of arbitration shall be English.

(d) The courts at {{agreement_place}} shall have exclusive jurisdiction over any matters arising out of or in connection with this Agreement.


19. SEVERABILITY

If any provision of this Agreement is held to be invalid, illegal, or unenforceable, the remaining provisions shall continue in full force and effect.


20. ENTIRE AGREEMENT

This Agreement constitutes the entire agreement between the parties with respect to the subject matter hereof and supersedes all prior negotiations, representations, warranties, commitments, offers, and agreements, whether written or oral.


IN WITNESS WHEREOF, the parties hereto have set their hands on this Agreement on the day, month, and year first above written at {{agreement_place}}.



LANDLORD / LESSOR

Name:  {{landlord_full_name}}
Signature: _____________________________
Date:     {{agreement_date}}



TENANT / LESSEE

Name:  {{tenant_full_name}}
Signature: _____________________________
Date:     {{agreement_date}}



WITNESSES:

1. Name: _____________________________
   Address: _____________________________
   Signature: _____________________________

2. Name: _____________________________
   Address: _____________________________
   Signature: _____________________________`,
};

export default rentalAgreementTemplate;
