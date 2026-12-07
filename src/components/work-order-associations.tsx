'use client';

import { useMemo, useState } from 'react';

type CustomerOption = { id: string; name: string; company_id: string };
type PropertyOption = {
  id: string;
  address: string;
  company_id: string;
  customer_id: string;
};
type TechnicianOption = { id: string; full_name: string; company_id: string };

export function WorkOrderAssociations({
  customers,
  properties,
  technicians,
  companyNames,
  companyId,
  defaultCustomerId,
  defaultPropertyId,
  defaultTechnicianId,
}: {
  customers: CustomerOption[];
  properties: PropertyOption[];
  technicians: TechnicianOption[];
  companyNames: Record<string, string>;
  companyId?: string;
  defaultCustomerId?: string;
  defaultPropertyId?: string;
  defaultTechnicianId?: string | null;
}) {
  const availableCustomers = companyId
    ? customers.filter((customer) => customer.company_id === companyId)
    : customers;
  const [customerId, setCustomerId] = useState(
    defaultCustomerId &&
      availableCustomers.some((customer) => customer.id === defaultCustomerId)
      ? defaultCustomerId
      : (availableCustomers[0]?.id ?? ''),
  );
  const customerProperties = useMemo(
    () => properties.filter((property) => property.customer_id === customerId),
    [properties, customerId],
  );
  const customerTechnicians = useMemo(
    () =>
      technicians.filter(
        (technician) =>
          technician.company_id ===
          availableCustomers.find((customer) => customer.id === customerId)
            ?.company_id,
      ),
    [technicians, availableCustomers, customerId],
  );
  const selectedProperty = customerProperties.some(
    (property) => property.id === defaultPropertyId,
  )
    ? defaultPropertyId!
    : (customerProperties[0]?.id ?? '');

  return (
    <>
      <label>
        Customer
        <select
          name='customer_id'
          required
          value={customerId}
          onChange={(event) => setCustomerId(event.target.value)}
        >
          {availableCustomers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
              {companyNames[customer.company_id]
                ? ` — ${companyNames[customer.company_id]}`
                : ''}
            </option>
          ))}
        </select>
      </label>
      <label>
        Property
        <select
          name='property_id'
          required
          defaultValue={selectedProperty}
          key={customerId}
        >
          {customerProperties.map((property) => (
            <option key={property.id} value={property.id}>
              {property.address}
            </option>
          ))}
        </select>
      </label>
      {customerId && customerProperties.length === 0 && (
        <p
          role='status'
          className='muted'
          style={{ gridColumn: '1 / -1', margin: 0 }}
        >
          This customer has no properties yet. Add one on the Properties page
          before saving the work order.
        </p>
      )}
      <label>
        Technician
        <select
          name='assigned_technician_id'
          defaultValue={defaultTechnicianId ?? ''}
          key={customerId}
        >
          <option value=''>Unassigned</option>
          {customerTechnicians.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.full_name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
