
 //Petruzsán Bálint
import express from 'express'
import mysql from 'mysql2/promise'
import { myConfig } from './configDB.js'

import cors from 'cors'

const app = express()
app.use(express.json())
app.use(cors())
let connection

try {
    connection = mysql.createPool(myConfig)
    await connection.execute('SELECT 1')
    console.log('Sikeres adatbázis kapcsolódás!');

} catch (error) {
    console.log('HIBAAAAAA', error);
    process.exit(1)
}


//1.
app.get('/categories', async (req, resp) => {
    try {
        const sql = `SELECT id, name FROM categories
                     ORDER BY categories.name`

        const [rows] = await connection.execute(sql)
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


app.get('/categ', async (req, resp) => {
    try {
        const sql = `SELECT categories.id, categories.name,
                     MIN(products.thumbnail) AS thumbnail
                     FROM categories
                     LEFT JOIN products ON categories.id = products.category_id
                     GROUP BY categories.id, categories.name
                     ORDER BY categories.name`

        const [rows] = await connection.execute(sql)
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//2.
app.get('/products', async (req, resp) => {
    try {
        const sql = `SELECT categories.name AS categ_name, products.id, products.title,
        products.description, products.price, products.rating, products.brand,
        products.category_id, products.thumbnail
        FROM products, categories
        WHERE categories.id = products.category_id
        ORDER BY products.title`

        const [rows] = await connection.execute(sql)
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//3.
app.get('/products/:categId', async (req, resp) => {
    const { categId } = req.params

    try {
        const sql = `SELECT categories.name AS categ_name, products.id, products.title,
        products.description, products.price, products.rating, products.brand,
        products.category_id, products.thumbnail
        FROM products, categories
        WHERE categories.id = products.category_id AND categories.id = ?
        ORDER BY products.title`

        const [rows] = await connection.execute(sql, [categId])
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})

app.get('/search/:searchedText', async (req, resp) => {
    const { searchedText } = req.params
    const txt=`%${searchedText}%`

    try {
        const sql = `SELECT products.id, products.title,
        products.description, products.price, products.rating, products.brand,
        products.category_id, products.thumbnail, categories.name AS categ_name
        FROM products, categories
        WHERE products.category_id = categories.id
        AND (lower(products.title) LIKE lower(?)
        OR lower(products.brand) LIKE lower(?))
        ORDER BY products.title
            `

        const [rows] = await connection.execute(sql, [txt,txt])
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//4.
app.get('/cart', async (req, resp) => {
    try {
        const sql = `SELECT cart.product_id, products.title,
        cart.quantity, products.price, products.thumbnail
        FROM cart
        INNER JOIN products ON cart.product_id = products.id`

        const [rows] = await connection.execute(sql)
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//5.
app.post('/cart', async (req, resp) => {
    const { productId, qty } = req.body

    if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty < 1) {
        return resp.status(400).json({ msg: 'Hibás termékazonosító vagy mennyiség!' })
    }

    try {
        let sql = `SELECT COUNT(*) AS nr
                   FROM cart
                   WHERE product_id = ?`

        const [result] = await connection.execute(sql, [productId])

        if (result[0].nr > 0) {
            sql = `UPDATE cart
                   SET quantity = quantity + ?
                   WHERE product_id = ?`

            await connection.execute(sql, [qty, productId])

        } else {
            sql = `INSERT INTO cart (product_id, quantity)
                   VALUES (?, ?)`

            await connection.execute(sql, [productId, qty])
        }

        resp.status(201).json({ msg: 'Sikeres hozzáadás!' })

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//6.
app.patch('/cart/:product_id', async (req, resp) => {
    const { product_id } = req.params
    const { quantity } = req.body

    try {
        if (!Number.isInteger(quantity)) {
            resp.status(400).json({ msg: 'A módosításnak egész számnak kell lennie!' })
            return
        }

        let sql = `SELECT quantity
                   FROM cart
                   WHERE product_id = ?`

        const [result] = await connection.execute(sql, [product_id])

        if (result.length === 0) {
            resp.status(404).json({ msg: 'Nincs ilyen termék a kosárban!' })
            return
        }

        if (Number(result[0].quantity) + quantity < 1) {
            resp.status(400).json({ msg: 'A mennyiség legalább 1 legyen!' })
            return
        }

        sql = `UPDATE cart
               SET quantity = quantity + ?
               WHERE product_id = ?`

        await connection.execute(sql, [quantity, product_id])

        resp.status(200).json({ msg: 'Sikeres mennyiségmódosítás' })

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//7.
app.delete('/cart/:product_id', async (req, resp) => {
    const { product_id } = req.params

    try {
        const sql = `DELETE FROM cart
                     WHERE product_id = ?`

        await connection.execute(sql, [product_id])
        resp.status(200).json({ msg: 'Sikeres törlés!' })

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


//8.
app.delete('/cart', async (req, resp) => {
    try {
        const sql = `DELETE FROM cart`

        const [rows] = await connection.execute(sql)
        resp.status(200).json({ msg: 'A kosár tartalmát sikeresen törölted' })

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba - Nem sikerült a törlés!' })
    }
})


//9.
app.get('/cart/total', async (req, resp) => {
    try {
        const sql = `SELECT COALESCE(SUM(products.price * cart.quantity), 0) AS total
                     FROM cart
                     INNER JOIN products ON cart.product_id = products.id`

        const [rows] = await connection.execute(sql)
        resp.status(200).send(rows)

    } catch (error) {
        console.log(error)
        resp.status(500).json({ msg: 'Adatbázishiba!' })
    }
})


const port = 8000
app.listen(port, () => console.log(`Server listening on port: ${port}...`))
