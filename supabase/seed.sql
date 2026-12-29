-- Optional sample seed certificates for testing public verification right away
INSERT INTO public.certificates (
  apostille_number,
  status,
  document_type,
  holder_name,
  issuing_country,
  issuing_authority,
  signed_by,
  capacity,
  seal_stamp,
  issue_date,
  expiry_date,
  notes
)
VALUES
  (
    'NAR-2024-SE-00142',
    'verified',
    'Extract from Population Register',
    'Erik Lindqvist',
    'Sweden',
    'Notarius Publicus Stockholm',
    'Anna Bergstrom',
    'Notarius Publicus',
    'NP-STHLM-2024-0142',
    '2024-05-14',
    NULL,
    'Issued under the Hague Convention of 5 October 1961.'
  ),
  (
    'NAR-2025-SE-00289',
    'verified',
    'University Degree Certificate',
    'Sofia Holm',
    'Sweden',
    'Notarius Publicus Gothenburg',
    'Johan Lind',
    'Authorized Public Notary',
    'NP-GBG-2025-0289',
    '2025-02-10',
    NULL,
    'Certified original academic transcript and diploma.'
  ),
  (
    'NAR-2023-SE-00091',
    'revoked',
    'Commercial Power of Attorney',
    'Nordic Trade AB',
    'Sweden',
    'Notarius Publicus Malmo',
    'Henrik Nystrom',
    'Notarius Publicus',
    'NP-MLM-2023-0091',
    '2023-09-01',
    NULL,
    'Certificate revoked upon issuer request due to document amendment.'
  )
ON CONFLICT (apostille_number) DO NOTHING;
