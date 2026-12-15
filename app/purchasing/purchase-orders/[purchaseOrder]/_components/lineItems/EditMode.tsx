import Card from "@/components/Card"
import { useAppForm } from "@/components/Form2"
import SectionTitle from "@/components/Text/SectionTitle"
import { usePurchasingActions, usePurchasingSelection } from "@/store/purchasingSlice"
import { toFracitonalDigits } from "@/utils/data/toFractionalDigits"
import { useStore } from "@tanstack/react-form"
import { useEffect, useMemo, useRef, useState } from "react"
import { handleLineItemUpdates } from "../../_functions/handleLineItemUpdates"
import { useRouter } from "next/navigation"
import { TbPlus, TbTrash, TbX } from "react-icons/tb"
import AddItem from "./AddItem"
import { removeLineItem } from "../../_functions/removeLineItem"
import useToast from "@/hooks/useToast"
import { useHotkeys } from "react-hotkeys-hook"

const LineItemRow = ({ form, index, id, options, itemName, onRemoved }: {
  form: any,
  index: number,
  id: string,
  options: any,
  itemName: string,
  onRemoved: (id: string) => void
}) => {
  // the row can briefly outlive its values while it's being removed
  const { quantity, pricePerUnit } = useStore(form.store, (state: any) => state.values.items[index]) ?? { quantity: 0, pricePerUnit: 0 };
  const total = toFracitonalDigits.curreny(quantity * pricePerUnit);
  const router = useRouter()
  const { toast } = useToast()
  const [isRemoving, setIsRemoving] = useState(false)

  const handleRemove = async () => {
    setIsRemoving(true)
    try {
      const result = await removeLineItem(id)

      if (result === 'received') {
        toast('Item not removed', `${itemName} has already been received, so it has to stay on this order.`, 'error')
        return
      }

      onRemoved(id)
      // looked up now because removing another row may have shifted this one
      const currentIndex = form.state.values.items.findIndex((i: any) => i.id === id)
      if (currentIndex !== -1) await form.removeFieldValue('items', currentIndex)
      router.refresh()
    } catch {
      toast('Item not removed', `${itemName} could not be removed. Please try again.`, 'error')
    } finally {
      setIsRemoving(false)
    }
  }

  return (
    <div className="flex flex-col gap-1 w-full">
      <label className="font-medium text-xl text-base-content">{itemName}</label>

      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 w-full gap-2'>
        <form.AppField
          name={`items[${index}].quantity`} >
          {(subField: any) => (
            <subField.NumberField label={'Quantity'} labelClass="soft" />
          )}
        </form.AppField>
        <form.AppField
          name={`items[${index}].pricePerUnit`} >
          {(subField: any) => (
            <subField.NumberField label={'Price Per Unit'} labelClass="soft" />
          )}
        </form.AppField>
        <form.AppField
          name={`items[${index}].uomId`} >
          {(subField: any) => (
            <subField.SelectField label={'UOM'} labelClass="soft" options={options.uoms.map((u: any) => ({ label: u.name, value: u.id }))} />
          )}
        </form.AppField>
        <div className="flex flex-col gap-2">
          <label className="font-normal text-lg text-base-content/70">Total</label>
          <div className="flex flex-col justify-center h-full">
            <div className="font-light text-lg text-base-content/80">{`$ ${total}`}</div>
          </div>
        </div>

        <div className="flex flex-col items-end justify-center ">
          <button
            type="button"
            onClick={() => handleRemove()}
            disabled={isRemoving}
            aria-label={`Remove ${itemName}`}
            className="btn btn-soft btn-error"
          >
            <TbTrash className={'size-4'} />
          </button>
        </div>
      </div>
    </div>
  )
}

const EditMode = () => {
  const { orderItems, options, purchaseOrder } = usePurchasingSelection()
  const { setLineItemsMode } = usePurchasingActions()
  const router = useRouter()
  const [isAddMode, setIsAddMode] = useState<boolean>(false);

  const defaultValues = useMemo(() => {
    return orderItems.map((i: any) => ({
      id: i.id,
      uomId: i.uomId,
      itemName: i.item.name,
      quantity: i.quantity,
      pricePerUnit: i.pricePerUnit
    }))

  }, [orderItems])

  const handleAddItem = async () => {
    setIsAddMode(true);
  }

  const form = useAppForm({
    defaultValues: {
      items: defaultValues
    },
    onSubmit: ({ value }) => {
      if (!purchaseOrder) return;
      handleLineItemUpdates(value.items, purchaseOrder.id)
      setLineItemsMode('view')

      router.refresh()

    }
  });

  // a refresh that started before a removal finished can still contain the removed item
  const removedIds = useRef(new Set<string>())

  // the form ignores new defaults once it has been changed, so newly added items are appended by hand
  useEffect(() => {
    const current = form.state.values.items
    const added = defaultValues.filter(d => !removedIds.current.has(d.id) && !current.some(c => c.id === d.id))
    if (added.length > 0) form.setFieldValue('items', [...current, ...added])
  }, [defaultValues, form])

  useHotkeys('ctrl+r', () => setIsAddMode(state => !state), { preventDefault: true })


  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <SectionTitle>Order Items</SectionTitle>
        {!isAddMode && (<button onClick={() => handleAddItem()} className="btn btn-secondary flex gap-2 items-center justify-center">
          <TbPlus className="size-4" />
          Add Item
        </button>
        )}

        {isAddMode && (<button onClick={() => setIsAddMode(false)} className="btn btn-warning flex gap-2 items-center justify-center">
          <TbX className="size-4" />
          Cancel
        </button>
        )}
      </div>

      {isAddMode && <AddItem setIsAddMode={setIsAddMode} />}


      {!isAddMode && (
        <Card.Root>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
            className="flex flex-col gap-4"
          >


            <form.AppField name="items" mode="array">
              {(field: any) => {
                return (
                  <div className="flex flex-col gap-4">
                    {field.state.value.map((item: any, i: number) => {
                      return (
                        <LineItemRow
                          key={item.id}
                          form={form}
                          index={i}
                          id={item.id}
                          options={options}
                          itemName={item.itemName}
                          onRemoved={(id) => removedIds.current.add(id)}
                        />
                      )
                    })}
                  </div>
                )
              }}

            </form.AppField>


            <div className="flex gap-2">
              <form.AppForm>
                <form.SubmitButton />
              </form.AppForm>

              <button type={'button'} className="btn btn-warning" onClick={() => setLineItemsMode('view')}>Cancel</button>
            </div>


          </form>


        </Card.Root>
      )}


    </div>
  )
}



export default EditMode
