import { AlertTriangle, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  createPriceApi,
  createProductApi,
  deletePriceApi,
  deleteProductApi,
  loadProductManagementPrices,
  loadProducts,
  loadRegions,
  loadRequestTypes,
  updatePriceApi,
  updateProductApi,
} from '../../api'
import type {
  PriceOption,
  ProductOption,
  RegionOption,
  RequestTypeOption,
} from '../../api'
import { Field } from '../Field/Field'
import './ProductManagement.css'

type ProductPriceDraft = {
  enabled: boolean
  amount: string
  unitsOfMeasure: string
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function ProductManagement() {
  const [products, setProducts] = useState<ProductOption[]>([])
  const [requestTypes, setRequestTypes] = useState<RequestTypeOption[]>([])
  const [regions, setRegions] = useState<RegionOption[]>([])
  const [prices, setPrices] = useState<PriceOption[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingProductId, setDeletingProductId] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedTypeIds, setSelectedTypeIds] = useState<string[]>([])
  const [priceDrafts, setPriceDrafts] = useState<Record<string, ProductPriceDraft>>({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const refreshData = useCallback(async () => {
    const [productResult, typeResult, regionResult, priceResult] =
      await Promise.all([
        loadProducts(),
        loadRequestTypes(),
        loadRegions(),
        loadProductManagementPrices(),
      ])

    if (!productResult.isSuccess || !productResult.data) {
      throw new Error(productResult.error?.message ?? 'Unable to load products.')
    }
    if (!typeResult.isSuccess || !typeResult.data) {
      throw new Error(typeResult.error?.message ?? 'Unable to load request types.')
    }
    if (!regionResult.isSuccess || !regionResult.data) {
      throw new Error(regionResult.error?.message ?? 'Unable to load regions.')
    }
    if (!priceResult.isSuccess || !priceResult.data) {
      throw new Error(priceResult.error?.message ?? 'Unable to load product prices.')
    }

    setProducts(productResult.data)
    setRequestTypes(typeResult.data)
    setRegions(regionResult.data)
    setPrices(priceResult.data)
  }, [])

  useEffect(() => {
    let mounted = true

    async function loadData() {
      try {
        await refreshData()
      } catch (loadError) {
        if (mounted) {
          setError(getErrorMessage(loadError, 'Unable to load product data.'))
        }
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    loadData()
    return () => {
      mounted = false
    }
  }, [refreshData])

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return products

    return products.filter((product) => {
      const typeNames = requestTypes
        .filter((type) => product.requestTypeIds.includes(type.id))
        .map((type) => type.name)
        .join(' ')
      return `${product.name} ${product.description} ${typeNames}`
        .toLowerCase()
        .includes(query)
    })
  }, [products, requestTypes, searchQuery])

  function resetEditor() {
    setSelectedProductId('')
    setName('')
    setDescription('')
    setSelectedTypeIds([])
    setPriceDrafts(
      Object.fromEntries(
        regions.map((region) => [
          region.id,
          { enabled: false, amount: '', unitsOfMeasure: 'unit' },
        ]),
      ),
    )
    setError('')
    setMessage('')
  }

  function editProduct(product: ProductOption) {
    setSelectedProductId(product.id)
    setName(product.name)
    setDescription(product.description)
    setSelectedTypeIds(product.requestTypeIds)
    setPriceDrafts(
      Object.fromEntries(
        regions.map((region) => {
          const price = prices.find(
            (item) => item.productId === product.id && item.regionId === region.id,
          )
          return [
            region.id,
            {
              enabled: Boolean(price),
              amount: price ? String(price.amount) : '',
              unitsOfMeasure: price?.unitsOfMeasure ?? 'unit',
            },
          ]
        }),
      ),
    )
    setError('')
    setMessage('')
  }

  function updatePriceDraft(
    regionId: string,
    update: Partial<ProductPriceDraft>,
  ) {
    setPriceDrafts((current) => ({
      ...current,
      [regionId]: {
        ...(current[regionId] ?? {
          enabled: false,
          amount: '',
          unitsOfMeasure: 'unit',
        }),
        ...update,
      },
    }))
  }

  function toggleRequestType(typeId: string) {
    setSelectedTypeIds((current) =>
      current.includes(typeId)
        ? current.filter((id) => id !== typeId)
        : [...current, typeId],
    )
  }

  async function saveProduct() {
    if (!name.trim()) {
      setError('Enter a product name.')
      return
    }
    if (name.trim().length > 30) {
      setError('Product name must be 30 characters or fewer.')
      return
    }
    if (!description.trim()) {
      setError('Enter a product description.')
      return
    }
    if (description.trim().length > 500) {
      setError('Description must be 500 characters or fewer.')
      return
    }
    if (selectedTypeIds.length === 0) {
      setError('Select at least one request type.')
      return
    }

    const activePrices = regions.filter((region) => priceDrafts[region.id]?.enabled)
    if (activePrices.length === 0) {
      setError('Add a price for at least one region so the product can be requested.')
      return
    }
    for (const region of activePrices) {
      const draft = priceDrafts[region.id]
      const amount = Number(draft.amount)
      if (!Number.isFinite(amount) || amount <= 0) {
        setError(`Enter a price greater than 0 for ${region.name}.`)
        return
      }
      if (!draft.unitsOfMeasure.trim() || draft.unitsOfMeasure.trim().length > 20) {
        setError(`Enter a unit of measure (up to 20 characters) for ${region.name}.`)
        return
      }
    }

    setIsSaving(true)
    setError('')
    setMessage('')
    try {
      const dto = {
        name: name.trim(),
        description: description.trim(),
        requestTypeIds: selectedTypeIds,
      }
      const productResult = selectedProductId
        ? await updateProductApi(selectedProductId, dto)
        : await createProductApi(dto)

      if (!productResult.isSuccess || !productResult.data) {
        throw new Error(productResult.error?.message ?? 'Unable to save product.')
      }

      const productId = productResult.data.id
      const existingPrices = prices.filter((price) => price.productId === productId)
      const existingByRegion = new Map(
        existingPrices.map((price) => [price.regionId, price]),
      )

      for (const region of regions) {
        const draft = priceDrafts[region.id]
        const existing = existingByRegion.get(region.id)
        if (draft?.enabled) {
          const price: PriceOption = {
            productId,
            regionId: region.id,
            amount: Number(draft.amount),
            unitsOfMeasure: draft.unitsOfMeasure.trim(),
          }
          const priceResult = existing
            ? await updatePriceApi(price)
            : await createPriceApi(price)
          if (!priceResult.isSuccess) {
            throw new Error(
              priceResult.error?.message ?? `Unable to save price for ${region.name}.`,
            )
          }
        } else if (existing) {
          const priceResult = await deletePriceApi(productId, region.id)
          if (!priceResult.isSuccess) {
            throw new Error(
              priceResult.error?.message ?? `Unable to remove the ${region.name} price.`,
            )
          }
        }
      }

      await refreshData()
      resetEditor()
      setMessage(selectedProductId ? 'Product updated.' : 'Product created.')
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Unable to save product.'))
      try {
        await refreshData()
      } catch {
        // Keep the original save error visible.
      }
    } finally {
      setIsSaving(false)
    }
  }

  async function removeProduct(product: ProductOption) {
    if (!window.confirm(`Delete “${product.name}”?`)) return

    setDeletingProductId(product.id)
    setError('')
    setMessage('')
    try {
      const result = await deleteProductApi(product.id)
      if (!result.isSuccess) {
        throw new Error(result.error?.message ?? 'Unable to delete product.')
      }
      if (selectedProductId === product.id) resetEditor()
      await refreshData()
      setMessage('Product deleted.')
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, 'Unable to delete product.'))
    } finally {
      setDeletingProductId('')
    }
  }

  return (
    <div className="product-management">
      <div className="product-management-header">
        <div>
          <p className="eyebrow">Catalog</p>
          <h2>Products</h2>
          <p>Add products to the request catalog and set their regional prices.</p>
        </div>
        <button className="btn primary" onClick={resetEditor} type="button">
          <Plus size={16} /> New product
        </button>
      </div>

      {(error || message) && (
        <div className={error ? 'notice danger' : 'notice success'}>
          {error && <AlertTriangle size={18} />}
          <div>
            <strong>{error ? 'Product update failed' : 'Saved'}</strong>
            <span>{error || message}</span>
          </div>
        </div>
      )}

      <div className="product-management-grid">
        <section className="panel product-editor">
          <div className="product-editor-title">
            <PackagePlus size={19} />
            <h3>{selectedProductId ? 'Edit product' : 'Create product'}</h3>
          </div>

          <Field label="Product name">
            <input
              maxLength={30}
              onChange={(event) => setName(event.target.value)}
              placeholder="For example, Laptop stand"
              value={name}
            />
          </Field>

          <Field label="Description">
            <textarea
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe the product"
              rows={3}
              value={description}
            />
          </Field>

          <div className="product-choice-group">
            <span className="field-label">Request types</span>
            <div className="product-checkbox-list">
              {requestTypes.map((type) => (
                <label className="product-checkbox-row" key={type.id}>
                  <input
                    checked={selectedTypeIds.includes(type.id)}
                    onChange={() => toggleRequestType(type.id)}
                    type="checkbox"
                  />
                  <span>{type.name}</span>
                </label>
              ))}
              {!isLoading && requestTypes.length === 0 && (
                <p className="product-muted">No request types are configured.</p>
              )}
            </div>
          </div>

          <div className="product-choice-group">
            <div>
              <span className="field-label">Regional prices</span>
              <p className="product-help">
                Set at least one price; products without a regional price cannot be added to requests.
              </p>
            </div>
            <div className="product-price-list">
              {regions.map((region) => {
                const draft = priceDrafts[region.id] ?? {
                  enabled: false,
                  amount: '',
                  unitsOfMeasure: 'unit',
                }
                return (
                  <div className="product-price-card" key={region.id}>
                    <label className="product-checkbox-row">
                      <input
                        checked={draft.enabled}
                        onChange={(event) =>
                          updatePriceDraft(region.id, { enabled: event.target.checked })
                        }
                        type="checkbox"
                      />
                      <span>
                        <strong>{region.name}</strong>
                        <small>{region.currency}</small>
                      </span>
                    </label>
                    {draft.enabled && (
                      <div className="product-price-fields">
                        <label>
                          <span>Price ({region.currency})</span>
                          <input
                            min="0.01"
                            onChange={(event) =>
                              updatePriceDraft(region.id, { amount: event.target.value })
                            }
                            step="0.01"
                            type="number"
                            value={draft.amount}
                          />
                        </label>
                        <label>
                          <span>Unit</span>
                          <input
                            maxLength={20}
                            onChange={(event) =>
                              updatePriceDraft(region.id, {
                                unitsOfMeasure: event.target.value,
                              })
                            }
                            placeholder="unit"
                            value={draft.unitsOfMeasure}
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="product-editor-actions">
            {selectedProductId && (
              <button className="btn" onClick={resetEditor} type="button">
                Cancel
              </button>
            )}
            <button
              className="btn primary"
              disabled={isSaving || isLoading}
              onClick={saveProduct}
              type="button"
            >
              {isSaving ? 'Saving…' : selectedProductId ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </section>

        <section className="panel product-list-panel">
          <div className="product-list-header">
            <div>
              <h3>Product catalog</h3>
              <p>{products.length} products</p>
            </div>
            <input
              aria-label="Search products"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search products"
              value={searchQuery}
            />
          </div>

          {isLoading ? (
            <p className="product-muted">Loading products…</p>
          ) : filteredProducts.length === 0 ? (
            <p className="product-muted">No products match your search.</p>
          ) : (
            <div className="product-list">
              {filteredProducts.map((product) => {
                const productTypeNames = requestTypes
                  .filter((type) => product.requestTypeIds.includes(type.id))
                  .map((type) => type.name)
                const regionalPriceCount = prices.filter(
                  (price) => price.productId === product.id,
                ).length
                return (
                  <article className="product-row" key={product.id}>
                    <div className="product-row-copy">
                      <strong>{product.name}</strong>
                      <p>{product.description}</p>
                      <div className="product-row-meta">
                        <span>{productTypeNames.join(', ') || 'No request type'}</span>
                        <span>{regionalPriceCount} regional prices</span>
                      </div>
                    </div>
                    <div className="product-row-actions">
                      <button
                        aria-label={`Edit ${product.name}`}
                        className="btn compact"
                        onClick={() => editProduct(product)}
                        type="button"
                      >
                        <Pencil size={14} /> Edit
                      </button>
                      <button
                        aria-label={`Delete ${product.name}`}
                        className="btn danger compact"
                        disabled={deletingProductId === product.id}
                        onClick={() => removeProduct(product)}
                        type="button"
                      >
                        <Trash2 size={14} />
                        {deletingProductId === product.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
